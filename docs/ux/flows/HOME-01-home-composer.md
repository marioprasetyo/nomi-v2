# HOME-01 — Start from one calm composer

- **Status:** `designed`
- **Domain:** HOME
- **Routes:** `/(app)`
- **Backend:** `home.rs`, `sessions.rs`, `showcase.rs`, `project_edit.rs`, `model_options.rs`
- **Preview:** `/redesign`
- **Pen:** `docs/ux/flows/HOME-01-home-composer.pen`
- **PR:** none yet
- **E2E:** `frontend-new/e2e/backend/chat.e2e.ts`

## User story
As a builder opening Nomi, I want one composer where I say what I want (app, deck or chat) and pick the model, so that I go from idea to work in seconds.

## Acceptance
- The composer is the first thing on Home and is focused on desktop.
- App, Deck and Chat modes change the button label ("Build app", "Create deck", "Ask Nomi"), localized in `en` and `id`.
- Starter chips fill the composer and live community showcase builds (`GET /api/showcase`) remix directly into the active workspace (`POST /api/showcase/:id/remix`).
- Submitting opens the right place: Build for apps and decks, Chat for questions; failures preserve the draft and uploaded files with an inline `StateBanner`.

## Happy path
1. Read the greeting ("What are we building, Budi?").
2. Choose App, Deck or Chat and a model.
3. Type a prompt or tap a starter chip.
4. Submit: apps and decks open Build (BUILD-01), questions open Chat (CHAT-01).
5. Or remix a community build from `GET /api/showcase`.

## States
| State | Behaviour |
|---|---|
| **Empty** | First visit: greeting, composer, starter chips, and an honest empty `StateBanner` if the showcase has 0 published apps. The submit button stays disabled until there is text. |
| **Loading** | Streams `projects`, `models`, and `showcase` via `ready`: shows `Skeleton` placeholders in the model trigger, My apps counter, and 3-card 16:9 showcase grid. |
| **Error** | Prompt failed or offline: preserves `draft` and uploaded `FileChip`s and shows an inline `StateBanner` with Retry (zero raw HTTP status codes). Showcase failure shows an inline `StateBanner` with Retry without blocking Home. |
| **Populated** | Active workspace pill, My apps popover with status dots, streamed models, and live community showcase grid with dynamic stack filters. |
| **Mobile** | Icon-only mode chips, stacked composer footer, sideways-scrolling starter chips, bottom-sheet popovers, community grid 2 then 1 column under 440px. |

## Viewports
- Desktop 1280×800: shell rail plus a centred composer, 3 community cards.
- Tablet 820×1180: sidebar as overlay with backdrop scrim, 2-column cards.
- Mobile 390×844 and 320 reflow: full-bleed, tab bar, 1-column cards under 440px.

## Components
- `src/lib/ui/shells/AppShell.svelte`
- `src/lib/ui/shells/MobileTabBar.svelte`
- `src/lib/ui/blocks/PromptComposer.svelte`
- `src/lib/ui/blocks/ModelPicker.svelte`
- `src/lib/ui/blocks/StarterChips.svelte`
- `src/lib/ui/blocks/CommunityCard.svelte`
- `src/lib/ui/blocks/FileChip.svelte`
- `src/lib/ui/blocks/StateBanner.svelte`
- `src/lib/ui/primitives/Popover.svelte`
- `src/lib/ui/primitives/Skeleton.svelte`

## Design system decisions
- Ported from `$lib/ds`: `$lib/ds/chrome` home composer parts.
- New in `$lib/ui`: none (upgraded `PromptComposer`, `ModelPicker`, `CommunityCard`, `PlanCard`, `MobileTabBar`, `AppShell` with localized copy props, loading/empty states, and draft-safe submit).
- Route-local: `HomeShell.svelte`, `HomeMain.svelte`, `memberStore.svelte.ts` (detached from `/redesign`).

## Notes from production
- Production `/(app)/+page.svelte` renders directly from `$lib/ui/` with real `ComposerUploads` file attachment, live `GET /api/showcase`, and `POST /api/showcase/:id/remix` (voice input stays hidden until backend audio transcription lands).

## Verification
- [ ] Desktop, tablet and mobile in dark and light in the preview
- [ ] Every state above reachable and checked
- [ ] Production route on `$lib/ui` with a Playwright e2e
