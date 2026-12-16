//! End-to-end integration tests for Cloudflare Workers for Platforms app deployments:
//! Admin Configuration (`domains.apps_base_domain`, `hosting`, `build_runner`), Shipyard Build
//! Runner compilation, Workers for Platforms upload, live secret sync, `<slug>.<apps_base_domain>`
//! subdomain rename, zero-rebuild 1-second rollback, Monitor metrics/usage/logs, take offline, and
//! project deletion.

use std::time::Duration;

use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use base64::Engine;
use http_body_util::BodyExt;
use nomi_agent_coding::project_file_key;
use nomi_sandbox::plan::build_archive;
use nomi_server::app::{build_router, AppState};
use serde_json::{json, Value};
use sqlx::PgPool;
use tower::ServiceExt;
use uuid::Uuid;
use wiremock::matchers::{header, method, path, path_regex};
use wiremock::{Mock, MockServer, ResponseTemplate};

const JWT_SECRET: &str = "test-secret-do-not-use-in-prod";

fn test_state(pool: PgPool) -> AppState {
    AppState {
        pool,
        jwt_secret: JWT_SECRET.to_string(),
        http_client: reqwest::Client::new(),
        settings_key: nomi_test_support::TEST_SETTINGS_KEY,
        mqtt_broker_host: nomi_test_support::TEST_MQTT_BROKER_HOST.to_string(),
        mqtt_broker_port: nomi_test_support::TEST_MQTT_BROKER_PORT,
        s3: None,
        project_storage: nomi_test_support::test_project_storage(),
        tool_catalog: std::sync::Arc::new(nomi_agent_core::ToolCatalog::empty()),
        email_codes: nomi_server::sign_in_codes::EmailCodes::Off,
        push: std::sync::Arc::new(nomi_server::push::NoopPush),
        shipyard: None,
    }
}

async fn request(
    router: axum::Router,
    verb: &str,
    uri: &str,
    token: &str,
    body: Option<Value>,
) -> (StatusCode, Value) {
    let mut builder = Request::builder()
        .method(verb)
        .uri(uri)
        .header("authorization", format!("Bearer {token}"));
    let body = match body {
        Some(b) => {
            builder = builder.header("content-type", "application/json");
            Body::from(b.to_string())
        }
        None => Body::empty(),
    };
    let response = router.oneshot(builder.body(body).unwrap()).await.unwrap();
    let status = response.status();
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    let parsed = if bytes.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&bytes)
            .unwrap_or_else(|_| Value::String(String::from_utf8_lossy(&bytes).into_owned()))
    };
    (status, parsed)
}

async fn login_admin(router: axum::Router, pool: &PgPool, email: &str) -> (String, Uuid) {
    let reg = Request::builder()
        .method("POST")
        .uri("/api/auth/register")
        .header("content-type", "application/json")
        .body(Body::from(
            json!({
                "email": email,
                "password": "correct-password",
                "org": { "mode": "create", "name": "Warung Kopi" }
            })
            .to_string(),
        ))
        .unwrap();
    router.clone().oneshot(reg).await.unwrap();
    let user_id: Uuid = sqlx::query_scalar(
        "UPDATE users SET is_platform_admin = true WHERE id = (SELECT user_id FROM web_credentials WHERE email = $1) RETURNING id",
    )
    .bind(email)
    .fetch_one(pool)
    .await
    .unwrap();

    let login = Request::builder()
        .method("POST")
        .uri("/api/auth/login")
        .header("content-type", "application/json")
        .body(Body::from(
            json!({ "email": email, "password": "correct-password" }).to_string(),
        ))
        .unwrap();
    let resp = router.oneshot(login).await.unwrap();
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    let body: Value = serde_json::from_slice(&bytes).unwrap();
    (body["access_token"].as_str().unwrap().to_string(), user_id)
}

async fn seed_sveltekit_project(state: &AppState, user_id: Uuid) -> Uuid {
    let org_id: Uuid = sqlx::query_scalar(
        "SELECT org_id FROM memberships WHERE user_id = $1 ORDER BY created_at LIMIT 1",
    )
    .bind(user_id)
    .fetch_one(&state.pool)
    .await
    .unwrap();
    let session_id: Uuid = sqlx::query_scalar(
        "INSERT INTO sessions (org_id, user_id, channel, chat_id) VALUES ($1, $2, 'web', $3) RETURNING id",
    )
    .bind(org_id)
    .bind(user_id)
    .bind(Uuid::new_v4().to_string())
    .fetch_one(&state.pool)
    .await
    .unwrap();
    let project_id: Uuid = sqlx::query_scalar(
        "INSERT INTO projects (user_id, org_id, session_id, name, stack, files_version, version) \
         VALUES ($1, $2, $3, 'Kopi Nusantara', 'sveltekit', 3, 2) RETURNING id",
    )
    .bind(user_id)
    .bind(org_id)
    .bind(session_id)
    .fetch_one(&state.pool)
    .await
    .unwrap();

    let files = [
        (
            "package.json",
            r#"{"name":"kopi","private":true,"scripts":{"build":"vite build"},"devDependencies":{"@sveltejs/kit":"^3.0.1","@sveltejs/adapter-node":"^6.0.0"}}"#,
        ),
        (
            "vite.config.ts",
            "import adapter from '@sveltejs/adapter-node';\nexport default {};\n",
        ),
        (
            "src/routes/+page.svelte",
            "<h1>Kopi Nusantara</h1>\n",
        ),
    ];
    for (p, content) in files {
        state
            .project_storage
            .put_bytes(
                &project_file_key(project_id, p),
                content.as_bytes().to_vec(),
                "text/plain",
            )
            .await
            .unwrap();
        sqlx::query(
            "INSERT INTO project_files (project_id, path, size_bytes) VALUES ($1, $2, $3)",
        )
        .bind(project_id)
        .bind(p)
        .bind(content.len() as i32)
        .execute(&state.pool)
        .await
        .unwrap();
    }
    project_id
}

#[sqlx::test(migrations = "../../migrations")]
async fn publishes_renames_rolls_back_syncs_secrets_and_deletes_app_on_cloudflare(pool: PgPool) {
    let cf_server = MockServer::start().await;
    let builder_server = MockServer::start().await;

    let built_tar = build_archive(&[
        (
            ".svelte-kit/cloudflare/_worker.js".to_string(),
            b"export default { fetch(req, env) { return env.ASSETS.fetch(req); } };".to_vec(),
        ),
        (
            ".svelte-kit/cloudflare/index.html".to_string(),
            b"<!doctype html><h1>Kopi Nusantara</h1>".to_vec(),
        ),
    ])
    .unwrap();
    let built_tar_b64 = base64::engine::general_purpose::STANDARD.encode(&built_tar);

    // Expect the Shipyard Build Runner to be called ONLY ONCE (publish #1); domain rename and
    // rollback reuse the stored BuildArtifact without rebuilding!
    Mock::given(method("POST"))
        .and(path("/build"))
        .and(header("authorization", "Bearer builder-key-xyz"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "ok": true,
            "output_dir": ".svelte-kit/cloudflare",
            "artifact_tar_b64": built_tar_b64,
            "log_tail": []
        })))
        .expect(1)
        .mount(&builder_server)
        .await;

    // Mock Cloudflare Workers for Platforms endpoints
    Mock::given(method("GET"))
        .and(path(
            "/accounts/cf-acc-1/workers/dispatch/namespaces/nomi-apps-prod",
        ))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "success": true,
            "result": { "namespace_name": "nomi-apps-prod" }
        })))
        .mount(&cf_server)
        .await;

    Mock::given(method("POST"))
        .and(path_regex(
            r"^/accounts/cf-acc-1/workers/dispatch/namespaces/nomi-apps-prod/scripts/[a-z0-9-]+/assets-upload-session$",
        ))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "success": true,
            "result": { "jwt": "assets-ready-jwt", "buckets": [] }
        })))
        .mount(&cf_server)
        .await;

    Mock::given(method("PUT"))
        .and(path_regex(
            r"^/accounts/cf-acc-1/workers/dispatch/namespaces/nomi-apps-prod/scripts/[a-z0-9-]+$",
        ))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "success": true,
            "result": { "id": "worker-1", "etag": "etag-1" }
        })))
        .mount(&cf_server)
        .await;

    Mock::given(method("DELETE"))
        .and(path_regex(
            r"^/accounts/cf-acc-1/workers/dispatch/namespaces/nomi-apps-prod/scripts/[a-z0-9-]+$",
        ))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "success": true })))
        .mount(&cf_server)
        .await;

    Mock::given(method("PUT"))
        .and(path_regex(
            r"^/accounts/cf-acc-1/workers/dispatch/namespaces/nomi-apps-prod/scripts/[a-z0-9-]+/secrets$",
        ))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "success": true,
            "result": { "name": "STRIPE_KEY" }
        })))
        .expect(1)
        .mount(&cf_server)
        .await;

    Mock::given(method("DELETE"))
        .and(path_regex(
            r"^/accounts/cf-acc-1/workers/dispatch/namespaces/nomi-apps-prod/scripts/[a-z0-9-]+/secrets/STRIPE_KEY$",
        ))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "success": true })))
        .expect(1)
        .mount(&cf_server)
        .await;

    Mock::given(method("PUT"))
        .and(path_regex(
            r"^/accounts/cf-acc-1/storage/kv/namespaces/kv-routes-1/values/.*$",
        ))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "success": true })))
        .mount(&cf_server)
        .await;

    Mock::given(method("DELETE"))
        .and(path_regex(
            r"^/accounts/cf-acc-1/storage/kv/namespaces/kv-routes-1/values/.*$",
        ))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "success": true })))
        .mount(&cf_server)
        .await;

    Mock::given(method("POST"))
        .and(path("/graphql"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "data": {
                "viewer": {
                    "accounts": [{
                        "current": [{
                            "dimensions": { "datetimeFiveMinutes": "2026-12-16T00:05:00Z" },
                            "sum": { "requests": 42, "errors": 0, "subrequests": 3 },
                            "quantiles": { "cpuTimeP50": 800.0, "cpuTimeP99": 2500.0 }
                        }],
                        "previous": []
                    }]
                }
            }
        })))
        .expect(1)
        .mount(&cf_server)
        .await;

    let state = test_state(pool.clone());
    let router = build_router(state.clone());
    let (token, user_id) = login_admin(router.clone(), &pool, "founder@nomi.test").await;

    // 1. Configure Admin -> Domains (existing apps_base_domain = nomiapp.wb.id), Hosting, & Build Runner
    let (st, _) = request(
        router.clone(),
        "PUT",
        "/api/admin/configuration/domains",
        &token,
        Some(json!({ "values": { "apps_base_domain": "nomiapp.wb.id" } })),
    )
    .await;
    assert_eq!(st, StatusCode::OK);

    let (st, _) = request(
        router.clone(),
        "PUT",
        "/api/admin/configuration/hosting",
        &token,
        Some(json!({
            "values": {
                "provider": "cloudflare",
                "cf_account_id": "cf-acc-1",
                "cf_api_token": "cf-secret-token",
                "cf_dispatch_namespace": "nomi-apps-prod",
                "cf_kv_namespace_id": "kv-routes-1",
                "cf_api_base": cf_server.uri(),
            }
        })),
    )
    .await;
    assert_eq!(st, StatusCode::OK);

    let (st, test_res) = request(
        router.clone(),
        "POST",
        "/api/admin/configuration/hosting/test",
        &token,
        Some(json!({ "values": {} })),
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(test_res["success"], true);

    let (st, _) = request(
        router.clone(),
        "PUT",
        "/api/admin/configuration/build_runner",
        &token,
        Some(json!({
            "values": {
                "primary": "shipyard",
                "boat_enabled": "off",
                "nirvana_enabled": "off",
                "shipyard_enabled": "on",
                "shipyard_builder_url": builder_server.uri(),
                "shipyard_builder_key": "builder-key-xyz",
            }
        })),
    )
    .await;
    assert_eq!(st, StatusCode::OK);

    // 2. Seed SvelteKit project and publish to Cloudflare
    let project_id = seed_sveltekit_project(&state, user_id).await;

    let (st, pub_started) = request(
        router.clone(),
        "POST",
        &format!("/api/projects/{project_id}/deploy/publish"),
        &token,
        Some(json!({})),
    )
    .await;
    assert_eq!(st, StatusCode::ACCEPTED, "{pub_started}");
    let publish_id = pub_started["id"].as_str().unwrap().to_string();
    assert_eq!(pub_started["deploy_provider"], "cloudflare");
    assert!(pub_started["url"]
        .as_str()
        .unwrap()
        .ends_with(".nomiapp.wb.id"));

    // Poll until background build + upload finishes
    let mut final_detail = Value::Null;
    for _ in 0..80 {
        let (st, detail) = request(
            router.clone(),
            "GET",
            &format!("/api/projects/{project_id}/deploy/publishes/{publish_id}"),
            &token,
            None,
        )
        .await;
        assert_eq!(st, StatusCode::OK);
        if detail["status"] != "running" {
            final_detail = detail;
            break;
        }
        tokio::time::sleep(Duration::from_millis(25)).await;
    }
    assert_eq!(final_detail["status"], "succeeded", "{final_detail}");
    assert_eq!(final_detail["build_runner"], "shipyard");
    assert_eq!(final_detail["can_roll_back"], true);

    // 3. Verify Deploy Overview, Monitor Metrics, Usage, and Logs
    let (st, overview) = request(
        router.clone(),
        "GET",
        &format!("/api/projects/{project_id}/deploy"),
        &token,
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(overview["available"], true);
    assert_eq!(overview["live"]["provider"], "cloudflare");

    let (st, metrics) = request(
        router.clone(),
        "GET",
        &format!("/api/projects/{project_id}/deploy/metrics?range=24h"),
        &token,
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(metrics["totals"]["requests"], 42);

    let (st, usage) = request(
        router.clone(),
        "GET",
        &format!("/api/projects/{project_id}/deploy/usage"),
        &token,
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(usage["provider"], "cloudflare");

    // 4. Live Secret Sync directly to Cloudflare User Worker
    let (st, _) = request(
        router.clone(),
        "PUT",
        &format!("/api/projects/{project_id}/secrets/STRIPE_KEY"),
        &token,
        Some(json!({ "value": "sk_live_secret" })),
    )
    .await;
    assert_eq!(st, StatusCode::NO_CONTENT);

    let (st, _) = request(
        router.clone(),
        "DELETE",
        &format!("/api/projects/{project_id}/secrets/STRIPE_KEY"),
        &token,
        None,
    )
    .await;
    assert_eq!(st, StatusCode::NO_CONTENT);

    // 5. Subdomain check and rename under apps_base_domain (nomiapp.wb.id)
    let (st, check_dom) = request(
        router.clone(),
        "GET",
        &format!("/api/projects/{project_id}/domain/check?subdomain=kopi-nusantara"),
        &token,
        None,
    )
    .await;
    assert_eq!(st, StatusCode::OK);
    assert_eq!(check_dom["available"], true);

    let (st, renamed) = request(
        router.clone(),
        "PUT",
        &format!("/api/projects/{project_id}/domain"),
        &token,
        Some(json!({ "subdomain": "kopi-nusantara" })),
    )
    .await;
    assert_eq!(st, StatusCode::OK, "{renamed}");
    assert_eq!(renamed["url"], "https://kopi-nusantara.nomiapp.wb.id");

    // 6. Zero-rebuild 1-second Rollback from stored BuildArtifact
    let (st, rolled_back) = request(
        router.clone(),
        "POST",
        &format!("/api/projects/{project_id}/deploy/publishes/{publish_id}/rollback"),
        &token,
        None,
    )
    .await;
    assert_eq!(st, StatusCode::ACCEPTED, "{rolled_back}");
    assert_eq!(rolled_back["status"], "succeeded");
    assert_eq!(rolled_back["rollback_of"], publish_id);
    assert_eq!(rolled_back["url"], "https://kopi-nusantara.nomiapp.wb.id");

    // 7. Take offline & Delete project
    let (st, _) = request(
        router.clone(),
        "DELETE",
        &format!("/api/projects/{project_id}/deploy/environments/production"),
        &token,
        None,
    )
    .await;
    assert_eq!(st, StatusCode::NO_CONTENT);

    let (st, _) = request(
        router.clone(),
        "DELETE",
        &format!("/api/projects/{project_id}"),
        &token,
        None,
    )
    .await;
    assert_eq!(st, StatusCode::NO_CONTENT);
}
