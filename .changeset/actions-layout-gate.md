---
"@tanksterai/tokens": minor
"@tanksterai/css": minor
"@tanksterai/react": minor
---

`Actions`, a row of buttons that keeps them apart on one line and when it wraps (`justify`: start, end, between; the primary action first), with its recipe `tankster-building-blocks--action-row`. Night Ledger shipped two buttons loose in a paragraph that touched on a phone; every product now uses this instead.

A layout gate on every recipe: controls at least `--space-2` apart and never overlapping, every target at least 24 by 24 px (WCAG 2.5.8), and whole screens reflowing to 320 px (WCAG 1.4.10; the 360 px extension popups keep their own popup gate). Open dialogs and open `<details>` are measured too. It found and fixed:
- `CollapsibleTrigger` was 20 px tall. It is now at least 24 px.
- The consent page was a fixed 420 px wide. It is now `w-full max-w-[420px]`.

The agent guide says the rule. The design-system page has cards for every export again: the Approval v2 components (ActionCard, RiskChip, ClaimQuote, AiCheck, request details, Collapsible) were missing, which failed `test/design-artifact.test.ts` on main.
