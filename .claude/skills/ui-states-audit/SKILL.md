---
name: ui-states-audit
description: Use before merging any change to a component, recipe or token in this repo, and whenever someone reports a missing focus, hover, pressed, selected, disabled, loading, empty or error state. Lists the states every control needs and the gate that proves each.
---

# UI states audit

A control is not done until every state below is designed, in both themes, and said in words where it carries meaning. Fix the design system first; a product never patches a look.

## States every interactive control needs

The last column of the table says what actually proves each state today; "not yet checked" means no gate enforces it, so measure it by hand and cite the number in the PR.

| State | Rule | Proved by | Not yet checked |
| --- | --- | --- | --- |
| Focus (keyboard) | Full-strength `ring-ring`, never a faded ring; 3:1 against its surface in dark and light | `test/source-rules.test.ts` (no faded focus ring in components, theme.css and recipe sources), `test/contrast.test.ts` (the `ring` role), `test/ui-checks-focus.test.ts` (the check itself, in Chromium), and in a product `defineUiChecks(..., { focus: true })` (opt-in: Tab through the page) | Contrast of the painted ring against the glass behind it |
| Forced colours | The `data-slot` is in the forced-colours focus rule in `theme.css` | `test/css.test.ts` | |
| Disabled | May fade (WCAG 1.4.3 exempts inactive controls); an active control may not; it is marked inactive, never shows the pointer and never traps focus | `test/contrast.test.ts` (fade rule); `test/browser/affordances.browser.test.ts` (disabled controls show `not-allowed`); `test/ui-checks-states.test.ts` (the check itself) and in a product `defineUiChecks(..., { states: true })` (opt-in: inactive cue, no pointer cursor, no focus trap) | That a disabled look meets any contrast beyond the fade rule |
| Clickable cursor | Every clickable control shows the pointer | `test/browser/affordances.browser.test.ts` | |
| Accessible name and role of selected or pressed state | Says so with `aria-*`, not colour alone | axe in the story and recipe gates (`npm run test:stories`, `test:recipes`) | That the visual style of the state differs from the rest |
| Hover | A visible change (colour, background, border, shadow, outline, text decoration, opacity or transform) | `test/ui-checks-states.test.ts` (the check itself, in Chromium) and in a product `defineUiChecks(..., { states: true })` (opt-in: a real mouse over every control; text fields, range and colour inputs, a checked radio, a selected tab, the current item (`aria-current`) and `data-hover-exempt` are exempt; everything else must change, a native `select` and a selected `option` included); `test/ui-checks-recipes.test.ts` runs it over every recipe with a control, with the known gaps named there | That the change is not colour alone, or that it reads as clearly as the focus ring; the check only proves something changed. It measures the control, its descendants, its parent, next sibling and `data-slot`; a style change on a further ancestor, or a colour it cannot read, is not proved (a colour it cannot read is reported as unverifiable, never passed) |
| Pressed (visual) | A visible change from the hovered look on mouse down | the same check | Touch and keyboard activation; only the mouse is pressed |
| Loading, empty, error | Each says what happened and what to do next | story play functions where a story exists | No gate requires a story per state |
| Reduced motion, reduced transparency | Glass degrades to opaque; motion stops | `test/budgets.test.ts`, `test/source-rules.test.ts` | |

## Process

1. List the component's interactive parts and tick each state above.
2. Run `npm run build`, `npm test`, `npm run test:stories`, `npm run test:recipes`, `npm run test:ui-checks`.
3. In a product, run `defineUiChecks` from `@tanksterai/css/ui-checks`: layout and axe at 320, 412 and 1280 px, plus the focus-indicator check when you pass `focus: true` and the hover, press and disabled-control check when you pass `states: true`.
   The state check presses real controls with the presses cancelled, but hover, focus and key handlers run: use test data, never a live account.
4. Measure, never eyeball: cite the number (contrast ratio, opacity, size) in the PR.
5. A gap the gates missed means a new gate, not only a fix.
