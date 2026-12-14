# AUTH-02 — Create an account and verify my email

- **Status:** `designed`
- **Domain:** AUTH
- **Routes:** `/(auth)/register`, `/(auth)/verify`
- **Backend:** `auth.rs`, `google_auth.rs`, `email_code.rs`
- **Preview:** `/redesign?view=auth`
- **PR:** none yet
- **E2E:** `frontend-new/e2e/backend/auth.e2e.ts`

## User story
As a new builder, I want to create an account with Google or a 6-digit email code, so that my account is mine and safe without another password.

## Acceptance
- Creating an account is Google or an email code only; no password is asked. A password can be set later in Settings.
- The code field takes paste and phone autofill (`one-time-code`), shows "Kirim ulang dalam 45 detik" as a timer, then "Kirim ulang kode".
- A wrong, expired or locked code each says what happened and what to do next, and "Ganti email" always leads back.
- Google sign-up skips the code and goes to first run (AUTH-06).

## Happy path
1. Open `/register` (or `/sign-in` for a new email): "Lanjutkan dengan Google" first, then the email field and "Lanjutkan dengan email".
2. The code goes out; `/verify` reads "Masukkan 6 digit kode yang kami kirim ke {email}."
3. Type or paste the 6 digits; the account is made and first run opens.

## States
| State | Behaviour |
|---|---|
| **Empty** | Email field with the example "cth. budi@warungkopi.id"; Google button above it. |
| **Loading** | The submit button shows "Mengirim kode…" and is busy; on verify, the field locks while the code is checked. |
| **Error** | "Kodenya belum cocok. Sisa {left} kali coba.", "Kode ini sudah tidak berlaku. Mulai lagi untuk dapat kode baru.", the locked message, "Kamu sudah meminta terlalu banyak kode. Coba lagi sekitar 1 jam lagi." and "Koneksi terputus. Periksa internet kamu, lalu coba lagi." in a StateBanner with the next action. |
| **Populated** | Verify shows the masked email, the resend timer, "Buka Gmail" for Gmail addresses, the spam note and "Ganti email". |
| **Mobile** | Flush sheet; the six code boxes span the column down to 320px; resend and "Ganti email" sit side by side and stack when narrow. |

## Viewports
- Desktop 1280×800: two sheets on the rail ground. The leading sheet sits on the aura with Nomi, the value line, the two checks and the crew; the main sheet holds the step in a 380px start-aligned column.
- Tablet 820×1180: the main sheet alone; the value line and checks sit above the step.
- Mobile 390×844 and 320 reflow: the sheet goes flush to the screen edges, the checks hide, buttons are 44px tall on touch and fields use 16px text.

## Components
- `src/lib/ui/shells/AuthShell.svelte`
- `src/lib/ui/blocks/AuthCard.svelte`
- `src/lib/ui/blocks/AuthStep.svelte`
- `src/lib/ui/blocks/OtpInput.svelte`
- `src/lib/ui/primitives/Button.svelte`
- `src/lib/ui/primitives/Input.svelte`

## Design system decisions
- Ported from `$lib/ds`: `$lib/ds/auth/AuthLayout` and `ErrorCallout`, replaced by `AuthShell` and `AuthStep`.
- New in `$lib/ui`: `AuthShell` (shell), `AuthStep` (block); `AuthCard`, `OtpInput`, `Button` (`loading`, `href`) and `Input` (`helper`, `required`) upgraded.
- Route-local: none.

## Verification
- [x] Desktop, tablet and mobile in dark and light in the preview
- [x] Every state above reachable and checked
- [ ] Production route on `$lib/ui` with a Playwright e2e
