---
name: sora-critique
description: "Unified impact-ranked visual audit, UX state completeness gate, hard AI-slop Refuse list, and surgical patch_preview steering moves blending Impeccable, Taste Skill, and DS v4 better-interface."
license: "Apache-2.0 / MIT (adapted from pbakaus/impeccable, Leonxlnx/taste-skill, and Nomi DS v4 better-interface)"
source: "Nomi Design Library (github.com/pbakaus/impeccable, github.com/Leonxlnx/taste-skill, and .claude/skills/better-interface)"
---
# Sora Critique: Audit by Impact, Subtract Slop & Polish Surgically

Read this alongside `sora-craft` and `pen-format` before saving v1, and apply it immediately when inspecting `screenshot_preview`. **Evidence, not vague adjectives.**

## 1. Impact-Ranked Audit Order (Fix Foundational Failures Before Polish)
Always inspect the rendered PNG and Rust diagnostics in this strict order (adapted from `better-interface` and `nomi-interface-craft`) so broken layout is never hidden behind cosmetic tweaks:

1. **Broken Geometry, Missing Icons & Clipping (Highest Priority):**
   - Are ANY icon boxes completely blank/empty because an unsupported icon name was used or forgotten?
   - Does ANY text collide with a sibling line (e.g., wrapped banner title colliding into subtitle), overflow out of its card, or get touched/sliced by a bottom tab bar or raised center FAB?
   - Are labels inside fixed-height buttons, filter pills, and badges vertically centered (`alignItems: "center"`), never stuck to the top edge?
   - Is every generated `_images/...` photo visibly rendered (zero blank grey/white boxes)?
2. **Accessibility, Contrast & Hit Areas:**
   - Does every text/surface pair meet WCAG AA (`>= 4.5:1` body, `>= 3:1` large/UI) against the **actual** color behind it (including dark swatches, photo scrims, and muted captions)?
   - Are all mobile tap targets `>= 44x44px` and status indicators paired with an icon or text sign (never color alone)?
3. **Layout, Alignment & UX States:**
   - Do currency amounts/KPIs align cleanly along a right edge (`tabularNums: true`)? Do all sections share consistent left/right margins?
   - Are real user states handled cleanly (populated, empty with single CTA, error with recovery step, confirmation/receipt)?
   - **Ask whether it should exist before polishing it:** removing a redundant badge, border, eyebrow, or filler card is always a valid fix.
4. **Copy, Typography & Rhythm:**
   - Is copy concrete, plain, and verb-first in the user's language (zero lorem ipsum, zero AI filler)? Does display type clearly outrank body (`>= 2.2x`)?
5. **Surface & Chrome Polish:**
   - Concentric radii (`outer = inner + padding`), subtle `1px` photo outlines, optical icon padding, and clean shadow vs. hairline separation.

## 2. The Hard Refuse List (Eliminate Before Saving v1)
- **NO eyebrows / kickers stacked over every heading** (`01 - FEATURED`, `OUR PHILOSOPHY`). Let the heading carry its own weight.
- **NO border soup or nested cards:** never draw uniform 1px 4-sided borders around every quick action, service tile, KPI card, and table row. Use whitespace, tonal elevation, or single-edge hairlines (`{"bottom": 1}`).
- **NO lazy 3-card icon grids** (`[icon] + [heading] + [2-line blurb]`) or decorative section numbers (`01`, `02`, `03`) on non-sequential content.
- **NO raw default frame names** like `"frame"` on visible design-system strips — give every board a clean title (`"Design System · Kanto"`).
- **NO one-sided colored accent stripes** (`{"left": 3}`), gradient text fills, glowing neon buttons on dark screens, washed pastel/mint app chrome, or emoji standing in for crisp Lucide icons.

## 3. Cognitive Load Gate
- **One primary accent CTA per screen**; secondary actions quiet neutral/outline; destructive actions separated.
- **`<= 5` top-level nav items** and **`<= 4` visible choices** per decision group.
- **`35-45%` breathing room** on Persuade pages; clean rhythmic alignment on Operate screens.

## 4. Surgical `patch_preview` Steering Moves
- **Zero-busywork rule:** If `screenshot_preview` returns **0 diagnostics** AND the PNG passes all 5 impact layers above, **present immediately** — do NOT invent unnecessary edits.
- **Consolidate systemic fixes:** If flaws exist, fix **ALL** of them in **ONE surgical `patch_preview` call** (NEVER rewrite `canvas.pen` via `save_preview`), choosing the narrowest move:
  - **`fix-layout`**: Resolve text collisions (`textGrowth: "fixed-width"`, `height: "fit_content"`), clipped bottom rows, missing icons, or unaligned currency columns.
  - **`distill`**: Remove border soup, eyebrows, redundant badges, or dead chrome so the primary job breathes.
  - **`polish`**: Align concentric radii, contrast, optical icon padding, or wire a missing `_images/` fill.
  - **`bolder` / `quieter`**: Strengthen flat display-to-body contrast (`>= 2.2x`) OR strip excess accent fills back to neutral ink so only the primary CTA pops.
  - **`add screen`**: Append a secondary screen cleanly via `{"op": "insert", "parent_id": "root", "node": {...}}`.
