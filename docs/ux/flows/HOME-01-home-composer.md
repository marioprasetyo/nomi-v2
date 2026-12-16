# HOME-01 — Start from one calm composer

- **Status:** `designed`
- **Domain:** HOME
- **Routes:** `/(app)`
- **Backend:** `home.rs`, `sessions.rs`, `showcase.rs`, `model_options.rs`
- **Preview:** `/redesign`
- **PR:** none yet
- **E2E:** `frontend-new/e2e/backend/chat.e2e.ts`

## User story
As a builder opening Nomi, I want one composer where I say what I want (app, deck or chat) and pick the model, so that I go from idea to work in seconds.

## Acceptance
- The composer is the first thing on Home and is focused on desktop.
- App, Deck and Chat modes change the button label ("Build app", "Create deck", "Ask Nomi"), and users can attach files (picker or drag-and-drop), dictate by voice (`VoiceDictation`), or `@` mention any crew member directly.
- The Home sidebar includes a `[ Crew | App ]` switcher and lists only active chats, groups, and project rooms (never cold crew placeholders).
- Starter chips and three community builds fill or remix a prompt; submitting opens Build for apps and decks or Chat for questions.

## Happy path
1. Read the greeting ("What are we building, Budi?").
2. Choose App, Deck or Chat and a model.
3. Type a prompt or tap a starter chip.
4. Submit: apps and decks open Build (BUILD-01), questions open Chat (CHAT-01).
5. Or remix a community build (Kopi Senja POS, Kasir & Invoice UMKM, Bima Studio Portfolio).

## States
| State | Behaviour |
|---|---|
| **Empty** | First visit: greeting, composer, starter chips and community builds; sidebar shows a calm "No active chats yet" empty cue. The send button stays disabled until there is text. |
| **Loading** | Instant SSR Home shell with v4 `Skeleton` placeholders in the sidebar and search palette while workspace threads hydrate. |
| **Error** | `StateBanner` (`kind="error"`) or inline upload chip retry with plain human copy and draft preserved — zero raw HTTP status numbers. |
| **Populated** | Workspace pill, "My apps" menu, `[ Crew | App ]` sidebar switcher with active DMs, groups, and project rooms, `@` crew mention picker, drag-and-drop `FileDropOverlay`, and real voice dictation. |
| **Mobile** | Edge-to-edge `100dvh` canvas with floating glassy topbar (`[=]` slide-out `MobileDrawer`, centered workspace pill, Inbox & Search), snap-scrolling starter chips, 16px inputs, and single-column community cards under 440px (no 5-tab bottom bar). |

## Viewports
- Desktop 1280×800: shell rail plus a centred composer, 3 community cards.
- Tablet 820×1180: sidebar as overlay, 2-column cards.
- Mobile 390×844 and 320 reflow: full-bleed with 1:1 swipeable slide-out `MobileDrawer` (Muse thumb bar, 3-col Crew mascot tiles, Groups, Project rooms, inline usage meter), 1-column cards under 440px.

## Components
- `src/lib/ui/shells/AppShell.svelte`
- `src/lib/ui/shells/MobileTabBar.svelte`
- `src/lib/ui/blocks/PromptComposer.svelte`
- `src/lib/ui/blocks/ModelPicker.svelte`
- `src/lib/ui/blocks/StarterChips.svelte`
- `src/lib/ui/blocks/CommunityCard.svelte`

## Design system decisions
- Ported from `$lib/ds`: `$lib/ds/chrome` home composer parts.
- New in `$lib/ui`: none.
- Route-local: Home greeting and workspace pill.

## Notes from the preview
- Production Home (`/(app)`) wires real file uploads (`ComposerUploads` + drag-and-drop `FileDropOverlay`), `@` crew mention picker, and `VoiceDictation` when supported by the browser; `/redesign` preview keeps demo stubs when no upload store is attached.

## Verification
- [ ] Desktop, tablet and mobile in dark and light in the preview
- [ ] Every state above reachable and checked
- [ ] Production route on `$lib/ui` with a Playwright e2e
