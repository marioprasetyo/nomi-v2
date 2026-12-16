//! Admin-editable app scaffolding templates per stack (`sveltekit`, `react`, `vue`, `astro`).
//!
//! New web projects are pre-seeded from the active scaffold on creation so Koda never spends turns
//! rewriting boilerplate (`package.json`, adapters, Tailwind v4, SEO meta tags, analytics helper)
//! from scratch and can focus directly on UI, pages, and features.

use chrono::{DateTime, Utc};
use nomi_storage::ProjectStore;
use serde::{Deserialize, Serialize};
use sqlx::PgConnection;
use uuid::Uuid;

use crate::files::{save_bytes, validate_path};

pub const SCAFFOLD_STACKS: [&str; 4] = ["sveltekit", "react", "vue", "astro"];
pub const MAX_SCAFFOLD_FILES: usize = 64;
pub const MAX_SCAFFOLD_FILE_BYTES: usize = 256 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ScaffoldFile {
    pub path: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ScaffoldTemplate {
    pub stack: String,
    pub name: String,
    pub description: String,
    pub files: Vec<ScaffoldFile>,
    pub is_custom: bool,
    pub updated_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScaffoldSummary {
    pub stack: String,
    pub name: String,
    pub description: String,
    pub file_count: usize,
    pub is_custom: bool,
    pub updated_at: Option<DateTime<Utc>>,
}

fn file(path: &str, content: &str) -> ScaffoldFile {
    ScaffoldFile {
        path: path.to_string(),
        content: content.to_string(),
    }
}

pub fn default_scaffold(stack: &str) -> Option<ScaffoldTemplate> {
    match stack {
        "sveltekit" => Some(sveltekit_default()),
        "react" => Some(react_default()),
        "vue" => Some(vue_default()),
        "astro" => Some(astro_default()),
        _ => None,
    }
}

pub fn default_scaffolds() -> Vec<ScaffoldTemplate> {
    SCAFFOLD_STACKS
        .iter()
        .filter_map(|stack| default_scaffold(stack))
        .collect()
}

fn sveltekit_default() -> ScaffoldTemplate {
    ScaffoldTemplate {
        stack: "sveltekit".to_string(),
        name: "SvelteKit 3 + Svelte 5".to_string(),
        description: "Nomi's default full-stack starter with Tailwind CSS v4, Cloudflare/Node dual adapter, SEO/OpenGraph meta tags, and built-in analytics.".to_string(),
        is_custom: false,
        updated_at: None,
        files: vec![
            file(
                "package.json",
                r##"{
	"name": "app",
	"private": true,
	"version": "0.0.1",
	"type": "module",
	"scripts": {
		"dev": "vite dev",
		"build": "vite build",
		"preview": "vite preview",
		"prepare": "echo ''",
		"check": "echo ok",
		"db:generate": "drizzle-kit generate"
	},
	"devDependencies": {
		"@sveltejs/adapter-cloudflare": "^8.0.4",
		"@sveltejs/adapter-node": "^6.0.0",
		"@sveltejs/kit": "^3.0.1",
		"@sveltejs/vite-plugin-svelte": "^7.3.0",
		"@tailwindcss/vite": "^4.3.0",
		"@types/node": "^22",
		"svelte": "^5.57.0",
		"svelte-check": "^4.7.0",
		"tailwindcss": "^4.3.0",
		"typescript": "^6.0.3",
		"vite": "^8.3.0",
		"wrangler": "^4.118.0",
		"@rolldown/binding-wasm32-wasi": "~1.2.14"
	},
	"overrides": {
		"@napi-rs/wasm-runtime": "1.2.5"
	},
	"imports": {
		"#lib": "./src/lib/index.js",
		"#lib/*": "./src/lib/*"
	}
}
"##,
            ),
            file(
                "vite.config.ts",
                r#"import tailwindcss from '@tailwindcss/vite';
import cloudflareAdapter from '@sveltejs/adapter-cloudflare';
import nodeAdapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

const isCloudflare = process.env.DEPLOY_TARGET === 'cloudflare';

export default defineConfig({
	server: { allowedHosts: ['.on.boat.dev'] },
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			adapter: isCloudflare ? cloudflareAdapter() : nodeAdapter()
		})
	]
});
"#,
            ),
            file(
                "tsconfig.json",
                r#"{
	"extends": "$app/tsconfig",
	"compilerOptions": { "strict": true, "types": ["$app/types", "node"] },
	"include": ["src", "vite.config.ts", "drizzle.config.ts"]
}
"#,
            ),
            file(
                "src/app.html",
                r#"<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<!-- nomi:seo:start -->
		<title>App</title>
		<meta name="description" content="Built with Nomi." />
		<meta property="og:type" content="website" />
		<meta property="og:title" content="App" />
		<meta property="og:description" content="Built with Nomi." />
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:title" content="App" />
		<meta name="twitter:description" content="Built with Nomi." />
		<!-- nomi:seo:end -->
		%sveltekit.head%
	</head>
	<body data-sveltekit-preload-data="hover">
		<div style="display: contents">%sveltekit.body%</div>
	</body>
</html>
"#,
            ),
            file(
                "src/app.d.ts",
                r#"declare global {
	namespace App {
		// interface Locals {}
	}
	interface Window {
		__nomiAnalytics?: { track: (name: string, path?: string) => void };
	}
}
export {};
"#,
            ),
            file(
                "src/env.ts",
                r#"import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'Database connection string.', schema: (v) => v },
	NOMI_PREVIEW: { description: 'Set by the Nomi preview.', schema: (v) => v }
});
"#,
            ),
            file(
                "src/lib/index.ts",
                "export { trackEvent } from './analytics.ts';\n",
            ),
            file(
                "src/lib/analytics.ts",
                r#"export function trackEvent(name: string, path?: string): void {
	if (typeof window !== 'undefined') {
		window.__nomiAnalytics?.track(name, path);
	}
}
"#,
            ),
            file("src/routes/layout.css", "@import 'tailwindcss';\n"),
            file(
                "src/routes/+layout.svelte",
                r#"<script lang="ts">
	import './layout.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{@render children()}
"#,
            ),
            file(
                "src/routes/+page.svelte",
                r#"<main class="flex min-h-screen items-center justify-center p-8">
	<p class="text-sm text-neutral-500">Ready to build.</p>
</main>
"#,
            ),
            file(
                ".gitignore",
                "node_modules\n/.svelte-kit\n/build\n.env\n.data\n*.db\n",
            ),
        ],
    }
}

fn react_default() -> ScaffoldTemplate {
    ScaffoldTemplate {
        stack: "react".to_string(),
        name: "React 19 + Vite".to_string(),
        description: "Browser SPA starter with React 19, Vite, Tailwind CSS v4, SEO/OpenGraph meta tags, and analytics helper.".to_string(),
        is_custom: false,
        updated_at: None,
        files: vec![
            file(
                "package.json",
                r#"{
  "name": "app",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": { "dev": "vite", "build": "tsc -b && vite build", "check": "tsc -b", "preview": "vite preview" },
  "dependencies": { "react": "^19.2.8", "react-dom": "^19.2.8" },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.0",
    "@types/node": "^24.13.3",
    "@types/react": "^19.2.18",
    "@types/react-dom": "^19.2.7",
    "@vitejs/plugin-react": "^6.1.1",
    "tailwindcss": "^4.3.0",
    "typescript": "~6.0.2",
    "vite": "^8.3.0",
    "@rolldown/binding-wasm32-wasi": "~1.2.14"
  },
  "overrides": { "@napi-rs/wasm-runtime": "1.2.5" }
}
"#,
            ),
            file(
                "vite.config.ts",
                r#"import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
	server: { allowedHosts: ['.on.boat.dev'] },
	plugins: [react(), tailwindcss()]
});
"#,
            ),
            file(
                "tsconfig.json",
                r#"{ "files": [], "references": [{ "path": "./tsconfig.app.json" }, { "path": "./tsconfig.node.json" }] }
"#,
            ),
            file(
                "tsconfig.app.json",
                r#"{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
    "target": "es2023", "lib": ["ES2023", "DOM"], "module": "esnext", "types": ["vite/client"],
    "skipLibCheck": true, "moduleResolution": "bundler", "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true, "moduleDetection": "force", "noEmit": true, "jsx": "react-jsx",
    "strict": true, "noUnusedLocals": true, "noUnusedParameters": true, "noFallthroughCasesInSwitch": true
  },
  "include": ["src"]
}
"#,
            ),
            file(
                "tsconfig.node.json",
                r#"{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    "target": "es2023", "lib": ["ES2023"], "types": ["node"], "skipLibCheck": true,
    "module": "nodenext", "allowImportingTsExtensions": true, "verbatimModuleSyntax": true,
    "moduleDetection": "force", "noEmit": true, "strict": true
  },
  "include": ["vite.config.ts"]
}
"#,
            ),
            file(
                "index.html",
                r#"<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <!-- nomi:seo:start -->
    <title>App</title>
    <meta name="description" content="Built with Nomi." />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="App" />
    <meta property="og:description" content="Built with Nomi." />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="App" />
    <meta name="twitter:description" content="Built with Nomi." />
    <!-- nomi:seo:end -->
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
"#,
            ),
            file(
                "src/lib/analytics.ts",
                r#"declare global {
  interface Window {
    __nomiAnalytics?: { track: (name: string, path?: string) => void };
  }
}

export function trackEvent(name: string, path?: string): void {
  window.__nomiAnalytics?.track(name, path);
}
"#,
            ),
            file(
                "src/main.tsx",
                r#"import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
"#,
            ),
            file(
                "src/App.tsx",
                r#"export default function App() {
  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <p className="text-sm text-neutral-500">Ready to build.</p>
    </main>
  );
}
"#,
            ),
            file("src/index.css", "@import 'tailwindcss';\n"),
            file(".gitignore", "node_modules\ndist\n.env\n"),
        ],
    }
}

fn vue_default() -> ScaffoldTemplate {
    ScaffoldTemplate {
        stack: "vue".to_string(),
        name: "Vue 3 + Vite".to_string(),
        description: "Browser SPA starter with Vue 3 Composition API, Tailwind CSS v4, SEO/OpenGraph meta tags, and analytics helper.".to_string(),
        is_custom: false,
        updated_at: None,
        files: vec![
            file(
                "package.json",
                r#"{
  "name": "app",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": { "dev": "vite", "build": "vue-tsc -b && vite build", "check": "vue-tsc -b", "preview": "vite preview" },
  "dependencies": { "vue": "^3.5.42" },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.0",
    "@types/node": "^24.13.3",
    "@vitejs/plugin-vue": "^6.0.8",
    "@vue/tsconfig": "^0.9.1",
    "tailwindcss": "^4.3.0",
    "typescript": "~6.0.2",
    "vite": "^8.3.0",
    "vue-tsc": "^3.3.11",
    "@rolldown/binding-wasm32-wasi": "~1.2.14"
  },
  "overrides": { "@napi-rs/wasm-runtime": "1.2.5" }
}
"#,
            ),
            file(
                "vite.config.ts",
                r#"import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  server: { allowedHosts: ['.on.boat.dev'] },
  plugins: [vue(), tailwindcss()]
});
"#,
            ),
            file(
                "tsconfig.json",
                r#"{ "files": [], "references": [{ "path": "./tsconfig.app.json" }, { "path": "./tsconfig.node.json" }] }
"#,
            ),
            file(
                "tsconfig.app.json",
                r#"{
  "extends": "@vue/tsconfig/tsconfig.dom.json",
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
    "types": ["vite/client"], "noUnusedLocals": true, "noUnusedParameters": true, "noFallthroughCasesInSwitch": true
  },
  "include": ["src/**/*.ts", "src/**/*.tsx", "src/**/*.vue"]
}
"#,
            ),
            file(
                "tsconfig.node.json",
                r#"{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    "target": "es2023", "lib": ["ES2023"], "types": ["node"], "skipLibCheck": true,
    "module": "nodenext", "allowImportingTsExtensions": true, "verbatimModuleSyntax": true,
    "moduleDetection": "force", "noEmit": true, "strict": true
  },
  "include": ["vite.config.ts"]
}
"#,
            ),
            file(
                "index.html",
                r#"<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <!-- nomi:seo:start -->
    <title>App</title>
    <meta name="description" content="Built with Nomi." />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="App" />
    <meta property="og:description" content="Built with Nomi." />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="App" />
    <meta name="twitter:description" content="Built with Nomi." />
    <!-- nomi:seo:end -->
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
"#,
            ),
            file(
                "src/lib/analytics.ts",
                r#"declare global {
  interface Window {
    __nomiAnalytics?: { track: (name: string, path?: string) => void };
  }
}

export function trackEvent(name: string, path?: string): void {
  window.__nomiAnalytics?.track(name, path);
}
"#,
            ),
            file(
                "src/main.ts",
                r#"import { createApp } from 'vue';
import './style.css';
import App from './App.vue';

createApp(App).mount('#app');
"#,
            ),
            file(
                "src/App.vue",
                r#"<script setup lang="ts"></script>

<template>
  <main class="flex min-h-screen items-center justify-center p-8">
    <p class="text-sm text-neutral-500">Ready to build.</p>
  </main>
</template>
"#,
            ),
            file("src/style.css", "@import 'tailwindcss';\n"),
            file(".gitignore", "node_modules\ndist\n.env\n"),
        ],
    }
}

fn astro_default() -> ScaffoldTemplate {
    ScaffoldTemplate {
        stack: "astro".to_string(),
        name: "Astro 7 + Svelte Islands".to_string(),
        description: "Content-first Astro starter with Svelte 5 islands, Tailwind CSS v4, SEO/OpenGraph meta tags, and analytics helper.".to_string(),
        is_custom: false,
        updated_at: None,
        files: vec![
            file(
                "package.json",
                r#"{
  "name": "app",
  "type": "module",
  "private": true,
  "scripts": { "dev": "astro dev", "build": "astro check && astro build", "check": "astro check", "preview": "astro preview" },
  "dependencies": {
    "astro": "^7.3.8",
    "@astrojs/node": "^11.1.7",
    "@astrojs/svelte": "^9.0.1",
    "svelte": "^5.57.0",
    "tailwindcss": "^4.3.0",
    "@tailwindcss/vite": "^4.3.0"
  },
  "devDependencies": {
    "@astrojs/check": "^0.9.10",
    "typescript": "^6.0.3",
    "@rolldown/binding-wasm32-wasi": "~1.2.14"
  },
  "overrides": { "@napi-rs/wasm-runtime": "1.2.5" }
}
"#,
            ),
            file(
                "astro.config.mjs",
                r#"// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import svelte from '@astrojs/svelte';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [svelte()],
  vite: { plugins: [tailwindcss()] },
});
"#,
            ),
            file(
                "tsconfig.json",
                r#"{ "extends": "astro/tsconfigs/strict", "include": [".astro/types.d.ts", "**/*"], "exclude": ["dist"] }
"#,
            ),
            file("src/styles/global.css", "@import 'tailwindcss';\n"),
            file(
                "src/lib/analytics.ts",
                r#"declare global {
  interface Window {
    __nomiAnalytics?: { track: (name: string, path?: string) => void };
  }
}

export function trackEvent(name: string, path?: string): void {
  if (typeof window !== 'undefined') {
    window.__nomiAnalytics?.track(name, path);
  }
}
"#,
            ),
            file(
                "src/layouts/Layout.astro",
                r#"---
import '../styles/global.css';
interface Props {
  title?: string;
  description?: string;
}
const { title = 'App', description = 'Built with Nomi.' } = Astro.props;
---
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <!-- nomi:seo:start -->
    <title>{title}</title>
    <meta name="description" content={description} />
    <meta property="og:type" content="website" />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={title} />
    <meta name="twitter:description" content={description} />
    <!-- nomi:seo:end -->
  </head>
  <body>
    <slot />
  </body>
</html>
"#,
            ),
            file(
                "src/pages/index.astro",
                r#"---
import Layout from '../layouts/Layout.astro';
---
<Layout>
  <main class="flex min-h-screen items-center justify-center p-8">
    <p class="text-sm text-neutral-500">Ready to build.</p>
  </main>
</Layout>
"#,
            ),
            file(".gitignore", "node_modules\ndist\n.astro\n.env\n"),
        ],
    }
}

pub fn validate_scaffold_files(files: &[ScaffoldFile]) -> Result<(), String> {
    if files.is_empty() {
        return Err("scaffold must contain at least one file".to_string());
    }
    if files.len() > MAX_SCAFFOLD_FILES {
        return Err(format!("scaffold can have at most {MAX_SCAFFOLD_FILES} files"));
    }
    let mut seen = std::collections::HashSet::new();
    for file in files {
        validate_path(&file.path)?;
        if !seen.insert(file.path.as_str()) {
            return Err(format!("duplicate scaffold file path: {}", file.path));
        }
        if file.content.len() > MAX_SCAFFOLD_FILE_BYTES {
            return Err(format!("{} exceeds maximum scaffold file size", file.path));
        }
    }
    Ok(())
}

pub async fn load_scaffold(conn: &mut PgConnection, stack: &str) -> Result<Option<ScaffoldTemplate>, sqlx::Error> {
    let default = default_scaffold(stack);
    let row: Option<(String, String, serde_json::Value, DateTime<Utc>)> = sqlx::query_as(
        "SELECT name, description, files, updated_at FROM app_scaffolds WHERE stack = $1",
    )
    .bind(stack)
    .fetch_optional(&mut *conn)
    .await?;

    if let Some((name, description, raw_files, updated_at)) = row {
        if let Ok(files) = serde_json::from_value::<Vec<ScaffoldFile>>(raw_files) {
            return Ok(Some(ScaffoldTemplate {
                stack: stack.to_string(),
                name,
                description,
                files,
                is_custom: true,
                updated_at: Some(updated_at),
            }));
        }
    }
    Ok(default)
}

pub async fn list_scaffolds(conn: &mut PgConnection) -> Result<Vec<ScaffoldSummary>, sqlx::Error> {
    let mut out = Vec::with_capacity(SCAFFOLD_STACKS.len());
    for stack in SCAFFOLD_STACKS {
        if let Some(tpl) = load_scaffold(conn, stack).await? {
            out.push(ScaffoldSummary {
                stack: tpl.stack,
                name: tpl.name,
                description: tpl.description,
                file_count: tpl.files.len(),
                is_custom: tpl.is_custom,
                updated_at: tpl.updated_at,
            });
        }
    }
    Ok(out)
}

pub async fn save_scaffold(
    conn: &mut PgConnection,
    stack: &str,
    name: &str,
    description: &str,
    files: &[ScaffoldFile],
    updated_by: Uuid,
) -> Result<ScaffoldTemplate, String> {
    if !SCAFFOLD_STACKS.contains(&stack) {
        return Err(format!("unknown scaffold stack: {stack}"));
    }
    let name = name.trim();
    if name.is_empty() {
        return Err("scaffold name is required".to_string());
    }
    validate_scaffold_files(files)?;
    let files_json = serde_json::to_value(files).map_err(|e| e.to_string())?;
    let updated_at: DateTime<Utc> = sqlx::query_scalar(
        "INSERT INTO app_scaffolds (stack, name, description, files, updated_by, updated_at) \
         VALUES ($1, $2, $3, $4, $5, now()) \
         ON CONFLICT (stack) DO UPDATE \
         SET name = EXCLUDED.name, description = EXCLUDED.description, files = EXCLUDED.files, \
             updated_by = EXCLUDED.updated_by, updated_at = now() \
         RETURNING updated_at",
    )
    .bind(stack)
    .bind(name)
    .bind(description.trim())
    .bind(files_json)
    .bind(updated_by)
    .fetch_one(&mut *conn)
    .await
    .map_err(|e| e.to_string())?;

    Ok(ScaffoldTemplate {
        stack: stack.to_string(),
        name: name.to_string(),
        description: description.trim().to_string(),
        files: files.to_vec(),
        is_custom: true,
        updated_at: Some(updated_at),
    })
}

pub async fn reset_scaffold(conn: &mut PgConnection, stack: &str) -> Result<Option<ScaffoldTemplate>, sqlx::Error> {
    sqlx::query("DELETE FROM app_scaffolds WHERE stack = $1")
        .bind(stack)
        .execute(&mut *conn)
        .await?;
    Ok(default_scaffold(stack))
}

/// Seeds a newly created (or untouched) web project with the active scaffold for `stack`.
/// Leaves `projects.version = 0` so planning can still switch backend/stack before Koda builds.
pub async fn seed_project(
    conn: &mut PgConnection,
    storage: &ProjectStore,
    project_id: Uuid,
    stack: &str,
) -> Result<usize, String> {
    let Some(tpl) = load_scaffold(conn, stack).await.map_err(|e| e.to_string())? else {
        return Ok(0);
    };
    let mut written = 0;
    for file in &tpl.files {
        save_bytes(conn, storage, project_id, &file.path, file.content.as_bytes()).await?;
        written += 1;
    }
    sqlx::query("UPDATE projects SET stack = $2, template = $2, updated_at = now() WHERE id = $1")
        .bind(project_id)
        .bind(stack)
        .execute(&mut *conn)
        .await
        .map_err(|e| e.to_string())?;
    Ok(written)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_default_scaffolds_include_seo_and_analytics() {
        for tpl in default_scaffolds() {
            validate_scaffold_files(&tpl.files).expect("default scaffold must be valid");
            assert!(
                tpl.files.iter().any(|f| f.path == "package.json"),
                "{} missing package.json",
                tpl.stack
            );
            assert!(
                tpl.files.iter().any(|f| f.path == "src/lib/analytics.ts" && f.content.contains("__nomiAnalytics")),
                "{} missing analytics.ts",
                tpl.stack
            );
            let has_seo = tpl.files.iter().any(|f| {
                f.content.contains("og:title")
                    && f.content.contains("og:description")
                    && f.content.contains("twitter:card")
            });
            assert!(has_seo, "{} missing SEO/OpenGraph meta tags", tpl.stack);
        }
    }

    #[test]
    fn rejects_invalid_or_duplicate_scaffold_paths() {
        assert!(validate_scaffold_files(&[]).is_err());
        assert!(validate_scaffold_files(&[file("../evil.txt", "x")]).is_err());
        assert!(validate_scaffold_files(&[
            file("package.json", "{}"),
            file("package.json", "{}")
        ])
        .is_err());
    }
}
