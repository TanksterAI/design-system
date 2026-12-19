---
name: ui-states-audit
description: Use before merging any change to a component, recipe or token in this repo, and whenever someone reports a missing focus, hover, pressed, selected, disabled, loading, empty or error state. Lists the states every control needs and the gate that proves each.
---

# UI states audit

A control is not done until every state below is designed, in both themes, said in words where it carries meaning, and proved by a test. Fix the design system first; a product never patches a look.

## States every interactive control needs

| State | Rule | Proved by |
| --- | --- | --- |
| Focus (keyboard) | Full-strength `ring-ring`, never a faded ring; 3:1 against its surface in dark and light | `test/source-rules.test.ts` (no faded ring), `test/contrast.test.ts`, `checkFocusIndicators` in `@tanksterai/css/ui-checks` (Tab through the page) |
| Hover | A visible change that is not colour alone where it matters | story play function |
| Pressed or selected | Says so in words or `aria-*`, not colour alone | story, axe |
| Disabled | Exempt from contrast, shown as inactive, `cursor-not-allowed` | `test/contrast.test.ts` fade rule |
| Loading, empty, error | Each says what happened and what to do next | story per state |
| Forced colours, reduced motion, reduced transparency | The `data-slot` is in the forced-colours focus rule in `theme.css` | `test/theme` gates, recipe gate |

## Process

1. List the component's interactive parts and tick each state above.
2. Run `npm run build`, `npm test`, `npm run test:stories`, `npm run test:recipes`.
3. In a product, run `defineUiChecks` from `@tanksterai/css/ui-checks`: layout, axe and the focus-indicator check at 320, 412 and 1280 px.
4. Measure, never eyeball: cite the number (contrast ratio, opacity, size) in the PR.
5. A gap the gates missed means a new gate, not only a fix.
