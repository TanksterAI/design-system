# @tanksterai/tokens

## 1.2.0

### Minor Changes

- c5a1d77: `Actions`, a row of buttons that keeps them apart on one line and when it wraps (`justify`: start, end, between; the primary action first), with its recipe `tankster-building-blocks--action-row`. Night Ledger shipped two buttons loose in a paragraph that touched on a phone; every product now uses this instead.
  
  A layout gate on every recipe: controls at least `--space-2` apart and never overlapping, every target at least 24 by 24 px (WCAG 2.5.8), and whole screens reflowing to 320 px (WCAG 1.4.10; the 360 px extension popups keep their own popup gate). Open dialogs and open `<details>` are measured too. It found and fixed:
  - `CollapsibleTrigger` was 20 px tall. It is now at least 24 px.
  - The consent page was a fixed 420 px wide. It is now `w-full max-w-[420px]`.
  
  The agent guide says the rule. The design-system page has cards for every export again: the Approval v2 components (ActionCard, RiskChip, ClaimQuote, AiCheck, request details, Collapsible) were missing, which failed `test/design-artifact.test.ts` on main.
- bcc9c84: Patterns/Approval v2: an approval page explains itself (TanksterAI/design-system#27).
  
  - New components: `RiskChip` (low, medium, high, in words), `ActionCard` with `ActionCardHeader`, `ActionCardTitle`, `ActionFacts` and `ActionFact` (a `tone` for the cost and the undo), `ClaimQuote` (an agent's reason or answer, labelled as a claim), `AiCheck` (match, partial, mismatch, unavailable, always labelled "AI check: verify against the facts above"), `Collapsible` (the native `<details>`, closed by default), `CodeBlock` (pretty JSON that wraps), `ShortId` and `shortenId` (long IDs shortened in the middle, with copy) and `KeyValueTable` (headers).
  - New token: `font-family.voice` (`--font-voice`), the voice of a quoted claim.
  - Patterns/Approval: Waiting now leads with the action card, the claims and the collapsed request details, with Ask beside Approve and Decline; new stories Card, Card with mismatch, Ask thread, Unknown operation and History row.
  - Rule 15 in the agent guide: an approval leads with what will happen, in words.
- 358e369: `@tanksterai/css/ui-checks`: the layout gate's checks, for every product's own pages. `defineUiChecks(test, expect, { routes })` writes Playwright tests that check each route at 320, 412 and 1280 px for layout and for axe's WCAG 2.2 AA rules. The layout checks:
  - Every control is at least 24 by 24 px and 8 px (`--space-2`) from the next.
  - No control overlaps another or is off-screen, unless a focusable region that scrolls sideways holds it.
  - Nothing runs past the edge.
  - Every `<details>` and dialog is opened and measured, and axe runs inside each dialog too.
  - The page is measured as tall as it is, so a sticky action bar sits where it rests.
  
  `checkLayout`, `checkAccessibility` and `layoutProblems` check one page. `finishAnimations` jumps every animation that ends to its end (a dialog's fade-in) and leaves a spinner spinning. The recipe gate runs the same function, which now measures more:
  - A field inside a `<label>` is measured as the label line a press reaches, for its size and its gaps.
  - Links in a row (not in a sentence) are targets.
  - A dialog already open is measured as it is.
  - Decoration (`aria-hidden`, or clipped with no text), fixed elements and content in a focusable region that scrolls sideways are not counted as spill.

## 1.1.0

No changes in this release.

## 1.0.2

No changes in this release.

## 1.0.1

No changes in this release.

## 1.0.0

### Major Changes

- 5019045: First release of Tankster UI · Ember Glass as three packages: `@tanksterai/tokens` (DTCG 2025.10 source built with Style Dictionary to tokens.css, the `--tk-*` migration aliases in tankster.css, tokens.json and SHA256SUMS), `@tanksterai/css` (one pre-compiled stylesheet, self-hosted Geist fonts, a Tailwind theme, HTML recipes, head recipes, the `@tanksterai/css/jsonld` helper and the agent guide) and `@tanksterai/react` (the React 19 components on Base UI). Adds the Dialog, Meter, Steps, the orbit chip, field error states and the solid danger button, and the success, raised-surface, divider and solid-danger roles with the spacing, radius and motion scales from design-tokens.
