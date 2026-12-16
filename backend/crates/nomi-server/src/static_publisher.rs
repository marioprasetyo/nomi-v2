//! Design previews published through Shipyard's static artifacts
//! (`nomi_agent_core::static_publish::StaticPublisher`): one static project per chat, in the
//! chat's organization, served by Shipyard as the files are. Each preview version gets the
//! address pinned to its own deployment, so a version's link never changes under it.

use std::sync::Arc;

use async_trait::async_trait;
use nomi_agent_core::static_publish::{NoStaticPublisher, PublishRequest, Published, SharedStaticPublisher, StaticPublisher};
use nomi_cloudflare::{BuildArtifact, CloudflareAppsConfig, CloudflareClient};
use nomi_shipyard::{Shipyard, ShipyardConfig, StaticPublish, StaticPublished};
use sqlx::PgPool;
use uuid::Uuid;

/// The provider's name on a Shipyard static publication.
pub const PROVIDER: &str = "shipyard";
/// The provider's name on a Cloudflare Workers for Platforms static publication.
pub const CLOUDFLARE_PROVIDER: &str = "cloudflare";
/// The alias that follows a chat's newest preview.
const ALIAS: &str = "latest";
/// What a chat's static project is called on Shipyard, before the chat's id.
const SLUG_PREFIX: &str = "design-";

/// The chat's static project on Shipyard.
pub fn project_slug(session_id: Uuid) -> String {
    format!("{SLUG_PREFIX}{}", session_id.simple())
}

/// The address of what Shipyard is serving: the deployment's own, which never moves.
pub fn address_of(config: &ShipyardConfig, published: &StaticPublished) -> Result<String, String> {
    if !published.is_ready() {
        return Err(format!("Shipyard isn't serving it yet ({})", published.status));
    }
    config.address(&published.preview_url).ok_or_else(|| "Shipyard gave an address that can't be used".to_string())
}

pub struct ShipyardStaticPublisher {
    pool: PgPool,
    http: reqwest::Client,
    config: ShipyardConfig,
}

impl ShipyardStaticPublisher {
    pub fn new(pool: PgPool, http: reqwest::Client, config: ShipyardConfig) -> Self {
        Self { pool, http, config }
    }

    /// Dynamically routes design preview static uploads (HTML decks / videos) to Cloudflare
    /// Workers for Platforms when Cloudflare Hosting + `apps_base_domain` are configured, falling
    /// back to Shipyard (`SHIPYARD_*`) or `NoStaticPublisher`.
    pub fn shared(pool: PgPool) -> SharedStaticPublisher {
        let pool_clone = pool.clone();
        let http = crate::http_client();
        let shipyard_fallback: SharedStaticPublisher = match ShipyardConfig::from_env() {
            Some(config) => Arc::new(Self::new(pool, http.clone(), config)),
            None => {
                static MISSING: std::sync::Once = std::sync::Once::new();
                MISSING.call_once(|| {
                    tracing::info!(
                        "SHIPYARD_URL / SHIPYARD_KEY aren't set: static previews will publish when Cloudflare Hosting is enabled"
                    )
                });
                Arc::new(NoStaticPublisher)
            }
        };
        Arc::new(RoutingStaticPublisher {
            pool: pool_clone,
            http,
            fallback: shipyard_fallback,
        })
    }
}

/// Immutable DNS-safe script slug (`<= 63` chars) for a Sora HTML deck/video version on Cloudflare.
pub fn cloudflare_design_slug(session_id: Uuid, deployment_nonce: Uuid) -> String {
    let sess = &session_id.simple().to_string()[..20];
    let ver = &deployment_nonce.simple().to_string()[..8];
    crate::routes::domain::apply_domain_suffix(&format!("{SLUG_PREFIX}{sess}-{ver}"))
}

pub struct CloudflareStaticPublisher {
    http: reqwest::Client,
    config: CloudflareAppsConfig,
    base_domain: String,
}

impl CloudflareStaticPublisher {
    pub fn new(
        http: reqwest::Client,
        config: CloudflareAppsConfig,
        base_domain: impl Into<String>,
    ) -> Self {
        Self {
            http,
            config,
            base_domain: base_domain.into(),
        }
    }
}

#[async_trait]
impl StaticPublisher for CloudflareStaticPublisher {
    async fn publish(&self, request: &PublishRequest<'_>) -> Result<Published, String> {
        let files: Vec<(String, Vec<u8>)> = request
            .files
            .iter()
            .map(|f| (f.path.clone(), f.content.clone().into_bytes()))
            .collect();
        let artifact = BuildArtifact::static_only(files, false)?;
        let slug = cloudflare_design_slug(request.session_id, Uuid::new_v4());
        let client = CloudflareClient::new(&self.http, &self.config);
        client
            .deploy_worker(
                &slug,
                &artifact,
                &[],
                &[
                    "nomi".to_string(),
                    "design-preview".to_string(),
                    format!("session:{}", request.session_id),
                ],
            )
            .await
            .map_err(|e| e.to_string())?;
        Ok(Published {
            provider: CLOUDFLARE_PROVIDER.to_string(),
            url: format!("https://{slug}.{}", self.base_domain),
        })
    }
}

pub struct RoutingStaticPublisher {
    pool: PgPool,
    http: reqwest::Client,
    fallback: SharedStaticPublisher,
}

#[async_trait]
impl StaticPublisher for RoutingStaticPublisher {
    async fn publish(&self, request: &PublishRequest<'_>) -> Result<Published, String> {
        let key = crate::relay_connection::settings_key_from_env();
        if let (Some(cf_cfg), Some(base_domain)) = (
            crate::configuration::cloudflare_hosting_for(&self.pool, key.as_ref()).await,
            crate::configuration::apps_base_domain_for(&self.pool).await,
        ) {
            let cf = CloudflareStaticPublisher::new(self.http.clone(), cf_cfg, base_domain);
            return cf.publish(request).await;
        }
        self.fallback.publish(request).await
    }
}

#[async_trait]
impl StaticPublisher for ShipyardStaticPublisher {
    async fn publish(&self, request: &PublishRequest<'_>) -> Result<Published, String> {
        let unreadable = |e: sqlx::Error| {
            tracing::error!(error = %e, "design preview: couldn't read the chat's organization");
            "the chat's organization couldn't be read".to_string()
        };
        let org: Option<(Uuid, String)> = sqlx::query_as("SELECT o.id, o.name FROM sessions s JOIN organizations o ON o.id = s.org_id WHERE s.id = $1")
            .bind(request.session_id)
            .fetch_optional(&self.pool)
            .await
            .map_err(unreadable)?;
        let (org_id, org_name) = org.ok_or("this chat couldn't be found")?;
        let org_key = org_id.to_string();

        let client = Shipyard::new(&self.http, &self.config);
        let quota = crate::shipyard::org_quota_patch(&self.pool, org_id).await.ok();
        client.put_org_with_quota(&org_key, &org_name, quota.as_ref()).await.map_err(|e| e.to_string())?;
        if let Err(e) = sqlx::query("UPDATE organizations SET shipyard_synced_at = now() WHERE id = $1").bind(org_id).execute(&self.pool).await {
            tracing::warn!(error = %e, "design preview: couldn't note the organization is on Shipyard");
        }

        let files: Vec<(String, Vec<u8>)> = request.files.iter().map(|f| (f.path.clone(), f.content.clone().into_bytes())).collect();
        let artifact = nomi_shipyard::bundle::zip_static(&files)?;
        let slug = project_slug(request.session_id);
        let publish = StaticPublish { project_slug: &slug, alias: ALIAS, spa_fallback: false };
        let published = client.static_publish(&org_key, &publish, artifact).await.map_err(|e| e.to_string())?;
        Ok(Published { provider: PROVIDER.to_string(), url: address_of(&self.config, &published)? })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn config() -> ShipyardConfig {
        ShipyardConfig { base_url: "https://ship.example.com/openapi/v1/integration".into(), key: "k".into(), reveal_key: None, webhook_secret: None }
    }

    fn published(status: &str, preview_url: &str) -> StaticPublished {
        StaticPublished {
            project_id: "p1".into(),
            project_slug: "x".into(),
            deployment_id: "d1".into(),
            status: status.into(),
            preview_url: preview_url.into(),
            alias: Some(ALIAS.into()),
            alias_url: Some("/alias/p1/latest".into()),
        }
    }

    #[test]
    fn a_chat_has_one_static_project() {
        let session_id = Uuid::parse_str("0193309a-4f5b-7b00-8cb5-123456789abc").unwrap();
        assert_eq!(project_slug(session_id), "design-0193309a4f5b7b008cb5123456789abc");
    }

    #[test]
    fn a_version_gets_its_deployments_own_address() {
        assert_eq!(address_of(&config(), &published("READY", "/dpl/d1")).as_deref(), Ok("https://ship.example.com/dpl/d1"));
        assert_eq!(address_of(&config(), &published("ready", "/dpl/d1")).as_deref(), Ok("https://ship.example.com/dpl/d1"));
    }

    #[test]
    fn nothing_is_given_out_until_shipyard_serves_it_at_a_usable_address() {
        assert_eq!(address_of(&config(), &published("BUILDING", "/dpl/d1")).unwrap_err(), "Shipyard isn't serving it yet (BUILDING)");
        assert_eq!(address_of(&config(), &published("READY", "//evil.example/dpl")).unwrap_err(), "Shipyard gave an address that can't be used");
        assert_eq!(address_of(&config(), &published("READY", "")).unwrap_err(), "Shipyard gave an address that can't be used");
    }

    #[tokio::test]
    async fn cloudflare_static_publisher_uploads_immutable_design_worker_under_base_domain() {
        use nomi_agent_core::design_artifact::ArtifactFile;
        use serde_json::json;
        use wiremock::matchers::{method, path_regex};
        use wiremock::{Mock, MockServer, ResponseTemplate};

        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path_regex(r"^/accounts/acc-1/workers/dispatch/namespaces/nomi-apps-prod/scripts/design-[a-z0-9-]+/assets-upload-session$"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "success": true,
                "result": { "jwt": "assets-jwt", "buckets": [] }
            })))
            .expect(1)
            .mount(&server)
            .await;

        Mock::given(method("PUT"))
            .and(path_regex(r"^/accounts/acc-1/workers/dispatch/namespaces/nomi-apps-prod/scripts/design-[a-z0-9-]+$"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "success": true,
                "result": { "id": "design-1" }
            })))
            .expect(1)
            .mount(&server)
            .await;

        let cf_cfg = CloudflareAppsConfig::new("acc-1", "tok-1", "nomi-apps-prod")
            .with_api_base(server.uri());
        let publisher = CloudflareStaticPublisher::new(reqwest::Client::new(), cf_cfg, "nomiapp.wb.id");
        let files = vec![ArtifactFile {
            path: "index.html".to_string(),
            content: "<!doctype html><h1>Slide 1</h1>".to_string(),
        }];
        let out = publisher
            .publish(&PublishRequest {
                user_id: Uuid::new_v4(),
                session_id: Uuid::new_v4(),
                version: 1,
                title: "Deck",
                files: &files,
            })
            .await
            .unwrap();
        assert_eq!(out.provider, CLOUDFLARE_PROVIDER);
        assert!(out.url.starts_with("https://design-"));
        assert!(out.url.ends_with(".nomiapp.wb.id"));
    }
}
