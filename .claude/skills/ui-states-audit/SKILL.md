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
| Disabled | May fade (WCAG 1.4.3 exempts inactive controls); an active control may not | `test/contrast.test.ts` (fade rule); `test/browser/affordances.browser.test.ts` (disabled controls show `not-allowed`) | |
| Clickable cursor | Every clickable control shows the pointer | `test/browser/affordances.browser.test.ts` | |
| Accessible name and role of selected or pressed state | Says so with `aria-*`, not colour alone | axe in the story and recipe gates (`npm run test:stories`, `test:recipes`) | That the visual style of the state differs from the rest |
| Hover | A visible change that is not colour alone where it matters | nothing | Hover has no gate |
| Pressed (visual) | Visible change on press | nothing | No gate |
| Loading, empty, error | Each says what happened and what to do next | story play functions where a story exists | No gate requires a story per state |
| Reduced motion, reduced transparency | Glass degrades to opaque; motion stops | `test/budgets.test.ts`, `test/source-rules.test.ts` | |

## Process

1. List the component's interactive parts and tick each state above.
2. Run `npm run build`, `npm test`, `npm run test:stories`, `npm run test:recipes`.
3. In a product, run `defineUiChecks` from `@tanksterai/css/ui-checks`: layout and axe at 320, 412 and 1280 px, plus the focus-indicator check when you pass `focus: true`.
4. Measure, never eyeball: cite the number (contrast ratio, opacity, size) in the PR.
5. A gap the gates missed means a new gate, not only a fix.
