# HOME-02 — Chat with any crew member directly

- **Status:** `designed`
- **Domain:** HOME
- **Routes:** `/(app)/chats`
- **Backend:** `sessions.rs`, `agents.rs`, `dynamic_agents.rs`
- **Preview:** `/redesign?view=crew`
- **PR:** none yet
- **E2E:** `frontend-new/e2e/backend/chat.e2e.ts`

## User story
As a builder, I want a messenger-style list of my crew and project rooms with unread and "needs you" markers, so that I can talk to the right specialist.

## Acceptance
- Groups: Pinned, Working now, Today, and earlier dates; empty groups hide, and an empty list says so.
- Rows show the bare mascot, chat title, preview, and time, with quick actions on desktop and long-press sheet on mobile.
- Search filters by title and filter chips narrow by status, showing an honest empty state when nothing matches.
- Tapping a row opens that chat (CHAT-01).

## Happy path
1. Open Chats (`/(app)/chats`) from the workspace rail or the phone bottom bar.
2. Browse Pinned, Working now, and chronological chat groups, or pick a crew member from the v4 workspace rail.
3. Filter by status or search chats by title; press `F2` to rename inline or open the chat options menu.
4. Open a chat thread or tap New chat (`/(app)/chat/new`).

## States
| State | Behaviour |
|---|---|
| **Empty** | Centered empty prompt with Nomi mascot and New chat button when no chats exist, or a clear "No chats match" state with Reset filter when search/filter finds nothing. |
| **Loading** | Instant SSR render with optimistic row updates on pin, rename, move, or delete; skeleton placeholders shown in the workspace search palette while querying `/search`. |
| **Error** | `StateBanner` (`kind="error"`) with plain human cause and a Retry button — zero raw HTTP status numbers or backend error slugs. |
| **Populated** | Grouped chats (Pinned, Working now, Today, Earlier) inside the v4 `AppShell` workspace with live recent threads, Crew list, `PlanCard` usage, and `⌘K` search palette. |
| **Mobile** | Full-screen list with search, filter pills, 5-tab `MobileTabBar` (`Home`, `Chats`, `Projects`, `Inbox`, `You`), and swipe-to-dismiss `Dialog` action sheets for rename, pin, move, and delete. |

## Viewports
- Desktop 1280×800: 54px icon spine + 256px workspace rail + full chats index stage.
- Tablet 820×1180: collapsible workspace rail drawer + chats stage.
- Mobile 390×844 and 320 reflow: full-screen chats list with bottom tab bar and touch-dismissible action sheets.

## Components
- `src/lib/ui/shells/AppShell.svelte`
- `src/lib/ui/shells/MobileTabBar.svelte`
- `src/lib/ui/blocks/PlanCard.svelte`
- `src/lib/ui/blocks/StateBanner.svelte`
- `src/lib/ui/primitives/Dialog.svelte`
- `src/lib/ui/primitives/Button.svelte`

## Design system decisions
- Ported from `$lib/ds`: chat list filtering, grouping, keyboard rename (`F2`), and move-to-project dialog behavior wired into v4 `ChatWorkspaceShell`.
- New in `$lib/ui`: swipe-to-dismiss mobile bottom sheet gesture on `Dialog.svelte`.
- Route-local: `src/routes/(app)/ChatWorkspaceShell.svelte`.

## Verification
- [ ] Desktop, tablet and mobile in dark and light verified live
- [ ] Every state above reachable and checked
- [ ] Production route on `$lib/ui` with a Playwright e2e
