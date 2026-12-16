---
name: nomi-ui-flows
description: Rules and schema for maintaining repo-synced per-user-story .pen files with connected flow arrows and verifying them in Nomi Flows (/flows). Use whenever creating or updating any user story or UI screen in Nomi.
---

# Nomi UI Flows (`.pen` per User Story)

Every user story in Nomi pairs its markdown spec with an OpenPencil `.pen` file in the repository so the whole team can inspect and edit final UI flows on staging and production at `/flows`.

## Non-negotiable rule for every agent

- Whenever you pick up or create a user story (`docs/ux/flows/<ID>-<slug>.md`), your PR **must** create or update its paired **`docs/ux/flows/<ID>-<slug>.pen`** file so the final UI in code and the `.pen` flow canvas stay in sync.
- Link the file in the story header: `- **Pen:** \`docs/ux/flows/<ID>-<slug>.pen\``.
- Creating a new story with `node scripts/new-user-story.mjs <DOMAIN> <slug> "<title>" --route <route>` automatically generates both `<ID>-<slug>.md` and `<ID>-<slug>.pen`.

## `.pen` flow file schema

Each `.pen` file is valid OpenPencil JSON (`version: "2.6"`, Nomi v4 `variables`, `children` frames) plus a `flow` section:

- `flow.storyId`: matching story ID (e.g. `AUTH-02`)
- `flow.route`: primary route path (e.g. `/(auth)/register`)
- `flow.previewUrl`: optional live route path (e.g. `/register`)
- `flow.sections`: grouped flow rows (`id`, `title`, `frameIds`)
- `flow.frames`: per-frame metadata keyed by top-level frame ID (`state`: `populated | empty | loading | error | mobile`, `viewport`: `desktop | tablet | mobile`, `theme`: `dark | light`, `platform`: `web | native`, `liveRoute`)
- `flow.edges`: directed flow arrows connecting screens or specific child trigger nodes:
  - `id`: unique edge ID
  - `fromFrameId` / `toFrameId`: valid top-level frame IDs in `children`
  - `fromNodeId` (optional): specific button/chip node ID inside `fromFrameId`
  - `fromSide` / `toSide`: `top | right | bottom | left`
  - `label`: concise action label shown on the arrow (e.g. `"Continue with email"`, `"Wrong code"`, `"Retry"`)
  - `kind`: `happy` (emerald primary path), `branch` (secondary/recovery path), or `error` (failure path)

## Visual & token rules inside `.pen`

- Bind colors to Nomi v4 variables (`$nv-bg`, `$nv-rail`, `$nv-surface`, `$nv-surface-2`, `$nv-border`, `$nv-border-strong`, `$nv-text`, `$nv-text-2`, `$nv-text-3`, `$nv-accent`, `$nv-accent-ink`, `$nv-accent-soft`, `$nv-danger`, `$nv-danger-soft`).
- Use real Indonesian builder copy (`Warung Kopi Bu Siti`, `Rp 249.000`, `26 Jul 2026`, Budi Santoso) — never lorem ipsum.
- Cover all 5 states (Empty, Loading, Error, Populated, Mobile) and connect recovery paths back to the main flow with arrows.

## Editing & verification workflow

1. Start local dev server (`cd frontend-new && npm run dev`) and open `http://localhost:5175/flows?story=<ID>`.
2. Toggle **Edit .pen** to arrange frames, edit copy/tokens, or drag between frame ports to add/edit flow arrows, then click **Save .pen** to write directly to `docs/ux/flows/<ID>-<slug>.pen`.
3. Use the **Sync / Live** toggle on any frame with `liveRoute` to verify the `.pen` design matches the live Svelte route.
4. Run mechanical lint before pushing:
   ```bash
   cd frontend-new
   npx vitest run --project unit src/lib/flows/ src/lib/ui/lint/ src/lib/ds/lint/
   npx svelte-check --tsconfig ./tsconfig.json
   ```
5. Staging (`v*.*.*-staging*`) and production (`v*.*.*`) tags automatically publish `/flows` (alongside `/ds` and `/design-system`) to the `nomi-gallery[-staging]` Cloudflare Worker.
