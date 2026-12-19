---
name: component-craft
description: Use when designing or changing a component, variant, pattern or token in this repo, or when a product asks for a look the package lacks. Covers hierarchy, layout and spacing, type, colour, motion, copy hooks, responsive behaviour, theming and edge cases, inside the Ember Glass rules.
---

# Component craft

Our own checklist, written after reading public design guidance (Impeccable, Hallmark, Vercel Web Interface Guidelines, AccessLint). It sits under the repo rules in CLAUDE.md: tokens only, no inline styles, glass degrades, motion stops, states said in words, every package change gets a changeset. Where this file and CLAUDE.md disagree, CLAUDE.md wins.

## 1. Decide the job first
Name the component's single job and the visitor mode it serves: Persuade (marketing, can carry a voice), Operate (state and task, favour consistency) or Read (prose, favour measure). Operate and Read surfaces are predictable on purpose.

## 2. Hierarchy and layout
- Squint test: with detail blurred, the primary element, the secondary one and the groups are still clear.
- Group by proximity before adding borders or containers. Use the spacing scale only; tight and generous intervals create rhythm.
- Use `gap` for sibling spacing; make width responses structural (reorder, collapse, reflow), and prefer container-aware layout when a component appears in different contexts.
- Do not make every group a card. A card inside a card is a smell.

## 3. Type
- Roles, not sizes: heading, body, label, metadata, data. Each role looks identical everywhere.
- Body at 16px or more; prose 45-75 characters wide; `text-wrap: balance` on headings, `pretty` on body.
- Labels are sentence case and untracked. Tabular figures where numbers line up.
- Test long strings, translation expansion (30-40%), zoom and fallback fonts.

## 4. Colour
- Roles from tokens. Text 4.5:1, large text and control edges 3:1, focus 3:1, over the brightest glass glow, in both themes. Add pairings to `test/contrast.test.ts` whenever a variant uses a role in a new way.
- Colour never carries meaning alone: add words, shape or position.
- Dark mode is composed, not inverted. Disabled may fade; active controls may not.

## 5. Motion
- Motion explains a change or is the one authored moment. Feedback 100-150 ms, routine 150-300 ms, layout or overlay 300-500 ms, a single focal entrance 500-800 ms. Exits faster than entrances.
- Only `transform` and `opacity` move; never `transition: all`. Hover moves a child, never the hit area.
- Stops under `prefers-reduced-motion`; essential feedback stays as a non-spatial change. JavaScript-driven motion checks the media query itself.
- Strikes at least 1.2 s apart, no red flashing, under 25% of the worst field (flash safety).

## 6. States
Every control has default, hover (pointer only), focus-visible, pressed or selected, disabled, loading, error and success where relevant. See the `ui-states-audit` skill. Each focusable `data-slot` belongs in the forced-colours focus rule.

## 7. Copy hooks
Components never ship product copy. They give the product room for it: stable slots for heading, description and action; errors tied to fields with `aria-describedby`; an `sr-only` word wherever a tone or state is shown.

## 8. Responsive and input
Mobile-first; breakpoints from content, not devices; controls 24 px minimum and 44 px where a thumb must land; nothing depends on hover; `pointer: coarse` gets bigger targets; safe-area insets for full-bleed.

## 9. Edge cases
Empty, one item, thousand items, very long text, missing image, offline, slow network, interrupted gesture, right-to-left, high contrast, forced colours.

## 10. Prove it
Story with a play function, recipe, `ssr.test.tsx` coverage for new exports, contrast pairings, `npm run test:stories`, `test:recipes`, a changeset, and measured numbers in the PR. A gap the gates missed is a new gate.

## Refuse list
Gradient text, decorative glass, side-stripe borders, hard offset shadows, identical card grids as page structure, a tracked-caps eyebrow above every heading, numbered sections that are not a sequence, emoji as icons, colour picked by product category, motion on every section.
