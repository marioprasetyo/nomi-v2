# Design-System & Motion Spec Reference (DS v4 Craft for Koda Handoff)

Distilled from Nomi's `better-design-system`, `better-motion`, and `nomi-interface-craft` skills. Attach relevant specs verbatim in `create_handoff` when the approved design includes multi-step flows, bottom sheets, or rich transitions.

## 1. Exact Motion Timings & Easing
- **Duration follows size:** Small micro-controls (`120-160ms`), popovers/dropdowns (`160-200ms`), sheets/dialogs/page swaps (`240-320ms`). Exits are `20-30%` shorter and travel less distance than enters.
- **Easing:** Always ease-out (`cubic-bezier(0.16, 1, 0.3, 1)` or `cubic-bezier(0.2, 0.8, 0.2, 1)`) for entrances; never ease-in on an entrance, never elastic bounce.
- **Scale follows element size:** Small button press `0.96-0.97`; menu/popover enter `0.96 -> 1`; full dialog/gate enter `0.98 -> 1`. Scale strictly from the trigger side (popover from trigger edge, centered dialog from center, corner badge from corner).
- **First render stays still:** Default initial page state never animates in on mount. Disable transitions during light/dark theme switches so surfaces flip cleanly together.
- **Review at 0.25x speed:** Remind Koda to verify complex multi-step transitions slowed down to spot clipped labels, blank overlap frames, or 1px layout shifts.

## 2. Standard Flow Patterns (Svelte 5 Cues)
- **Multi-step card (sign-in / verify / checkout):** Closed union step state; animate card height to measured inner wrapper (`bind:offsetHeight`), never `height: auto`; overlap outgoing/incoming steps in one `grid-area: 1 / 1` cell with `opacity + scale(0.96 -> 1)`; `Enter` advances, `Escape` steps back; focus OTP input synchronously on trigger tap with `inputmode="numeric"` and `tabular-nums`.
- **Full-screen mobile onboarding steps:** Push incoming step from `x: 100%` while outgoing moves to `-30%` and fades; keep the bottom action bar fixed outside `{#key step}` so it never slides; stagger title/body/CTA by `100ms` ONLY on welcome and completion screens; move focus to the new step heading after swap.
- **Mobile bottom sheets:** Sheet rises while backdrop fades; vertical drag-to-dismiss activates after `3px` from handle/header (`touch-action: none`), follows 1:1 downward with `5%` upward resistance, commits past 50% height or fast flick; trap focus inside and restore on close.
- **Mandatory gates (consent / terms / payment confirm):** No drag-to-dismiss, no backdrop click close, no Escape close; calm entrance (`opacity + 8px rise + scale 0.98`).

## 3. Agent-Friendly Component Library Rules
- Keep one flat component index listing every primitive and composite with its file path, closed variant props, and explicit "when NOT to use" boundary.
- Pair every visual token with a single semantic purpose so Koda never hardcodes arbitrary Tailwind colors (`bg-[#...]`) over system tokens.
