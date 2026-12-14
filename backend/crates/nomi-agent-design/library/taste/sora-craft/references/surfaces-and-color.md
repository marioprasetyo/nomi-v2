# Surfaces, Color Systems & Optical Polish (DS v4 Craft)

Distilled from Nomi's `better-ui`, `better-colors`, and `nomi-interface-craft` skills for `.pen`, decks, and web interfaces.

## 1. Concentric Geometry & Surface Depth
- **Outer radius = inner radius + padding:** When a rounded control or card sits inside a rounded container with even inset padding (`<= 24px`), compute the outer radius strictly as `inner + padding (+ border)`. Example: `8px` button inside `6px` padding -> `14px` outer container. Past `24px` padding or asymmetric layouts, treat them as independent surfaces.
- **Shadows for elevation, borders for structure:** Use subtle layered shadows only for floating layers (popovers, sheets, FABs, sticky bars) or surfaces resting over photography. Use crisp hairlines or tonal surface shifts for structural panels on flat canvas grounds — never stack heavy borders AND heavy shadows on every tile.
- **Subtle image outlines:** Give photographic frames and avatars a `1px` hairline outline (`rgba(0,0,0,0.08)` on light, `rgba(255,255,255,0.12)` on dark) so photos whose edges match the page ground never bleed ambiguously into the background.
- **Optical alignment:** Geometric centering often looks off-balance on icons and asymmetric shapes. Give buttons `2px` tighter padding on the icon side; nudge play triangles `1-2px` toward their point; match icon stroke thickness (`1.5-1.75px`) to adjacent text weight (`400-500`).

## 2. Color Ramps, Semantic Roles & Contrast
- **Ramps, not arbitrary hexes:** Build a coherent neutral ramp (canvas -> subtle surface -> elevated card -> subtle border -> muted ink -> primary ink) holding the same subtle undertone across every step.
- **Name primitives by hue, semantics by role:** Define `$color-bg`, `$color-surface`, `$color-border`, `$color-fg`, `$color-fg-muted`, `$color-accent`, `$color-accent-fg`, `$color-success`, `$color-warning`, `$color-danger`. Use each semantic token strictly in its role.
- **One color, one meaning:** Never reuse the brand accent for destructive states or reuse danger red for promotional tags on the same screen. Fill **exactly one** primary CTA per view with the accent; keep secondary actions neutral outline or quiet tonal fill.
- **Chart & categorical sets:** When creating multi-series charts or category badges, hold perceptual lightness and chroma steady while stepping hue evenly, ensuring every mark meets `>= 3:1` contrast against its surface and pairs with text labels.
- **Measure the actual rendered pair:** Always verify contrast (`>= 4.5:1` body text, `>= 3:1` large text >=24px / UI controls) against the exact background behind the text — including dark swatches, gradient cards, and scrims over photos. Small text over imagery MUST sit on a solid chip or dark linear scrim (`>= 0.72` opacity at the text edge).
