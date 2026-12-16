# CHAT-04 — Attach files or speak, with honest limits

- **Status:** `designed`
- **Domain:** CHAT
- **Routes:** `/(app)/chat/[id]`
- **Backend:** `attachment_uploads.rs`, `attachment_estimate.rs`, `attachments.rs`, `voice.rs`, `session_files.rs`
- **Preview:** `/ds`
- **PR:** none yet
- **E2E:** `frontend-new/e2e/backend/chat-files.e2e.ts`

## User story
As a builder, I want to attach files and images or record voice and see size limits, cost and errors up front, so that uploads never fail silently.

## Acceptance
- Each attachment shows name, size, upload progress and a remove button.
- Vision-model compatibility warnings appear inline before sending images to text-only models, offering Switch model or Send text only.
- A failed upload can be retried without re-picking the file, and never displays raw HTTP error codes.
- Clicking an attached PDF or cited source opens the 300ms slide-in `FileViewer` drawer directly at the target page.

## Happy path
1. Pick files/images in the chat or Home composer, or drag-and-drop them onto the stage (`FileDropOverlay`).
2. Watch per-file upload progress chips (`FileChip`); preview images or PDFs right from the chip.
3. Send the message; attachments appear above the user bubble and open in the `FileViewer` drawer (desktop) or full sheet (mobile).
4. Record voice via `VoiceDictation` when supported, review the live transcript in the composer, and send.

## States
| State | Behaviour |
|---|---|
| **Empty** | Clean composer bar with attach and voice buttons ready at idle. |
| **Loading** | Per-file upload progress indicator and PDF preview loading timer (`0:02`) inside `FileViewer`. |
| **Error** | Plain human error copy on failed upload chips (with Retry / Remove) and `FileViewer` preview errors (with Retry / Download) — zero raw status codes. |
| **Populated** | Ready file chips above composer, sent file cards above user turns, image gallery (`MediaBlock`), and 300ms `--nv-ease-drawer` `FileViewer` panel. |
| **Mobile** | Horizontal scrollable attachment chips, mobile action sheet for failed uploads, and full-screen sheet for `FileViewer` and `PhotoViewer`. |

## Viewports
- Desktop 1280×800: composer file rail + right-hand 300ms animated `FileViewer` side drawer.
- Tablet 820×1180: full-width composer rail + side drawer/sheet preview.
- Mobile 390×844 and 320 reflow: touch-friendly chips, model-fix banner, and full-height viewer sheet.

## Components
- `src/lib/ui/blocks/FileChip.svelte`
- `src/lib/ui/blocks/MediaBlock.svelte`
- `src/lib/ui/blocks/StateBanner.svelte`
- `src/lib/ui/blocks/RunStateCard.svelte`
- `src/lib/ui/primitives/Dialog.svelte`

## Design system decisions
- Ported from `$lib/ds`: existing `ComposerUploads`, `ModelFix`, `FileViewer`, and `PhotoViewer` pipelines preserved with raw error codes stripped and `--nv-ease-drawer` slide-in motion added.
- New in `$lib/ui`: `MediaBlock.svelte` (`sources`, `images`, `artifact` kinds) wired to `ChatView`'s `openSourceFile(source)` page jump.
- Route-local: `src/lib/chat/ChatView.svelte`, `src/lib/chat/AuraChatComposer.svelte`, `src/lib/chat/FileDropOverlay.svelte`.

## Verification
- [ ] Desktop, tablet and mobile in dark and light verified live
- [ ] Every state above reachable and checked
- [ ] Production route on `$lib/ui` with a Playwright e2e
