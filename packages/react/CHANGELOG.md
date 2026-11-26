# @tanksterai/react

## 1.2.0

### Minor Changes

- bcc9c84: Patterns/Approval v2: an approval page explains itself (TanksterAI/design-system#27).
  
  - New components: `RiskChip` (low, medium, high, in words), `ActionCard` with `ActionCardHeader`, `ActionCardTitle`, `ActionFacts` and `ActionFact` (a `tone` for the cost and the undo), `ClaimQuote` (an agent's reason or answer, labelled as a claim), `AiCheck` (match, partial, mismatch, unavailable, always labelled "AI check: verify against the facts above"), `Collapsible` (the native `<details>`, closed by default), `CodeBlock` (pretty JSON that wraps), `ShortId` and `shortenId` (long IDs shortened in the middle, with copy) and `KeyValueTable` (headers).
  - New token: `font-family.voice` (`--font-voice`), the voice of a quoted claim.
  - Patterns/Approval: Waiting now leads with the action card, the claims and the collapsed request details, with Ask beside Approve and Decline; new stories Card, Card with mismatch, Ask thread, Unknown operation and History row.
  - Rule 15 in the agent guide: an approval leads with what will happen, in words.

### Patch Changes

- Updated dependencies [bcc9c84]
  - @tanksterai/css@1.2.0

## 1.1.0

### Minor Changes

- 48b5f05: Outcomes, and a pattern for approvals. A flow that changes something now ends on an unmistakable result instead of a greyed-out button: the new `Outcome` component (a large icon in a tinted ring, a heading and what happened, in `success`, `danger`, `warning` and `neutral` tones; `level` sets the heading level; the title has `tabIndex={-1}` and no focus ring, so the page can focus it after a press, as what a screen reader announces). `Alert` gains a `success` variant and `StatusIndicator` a `success` tone, for an outcome the person wanted (`signal` stays the live mint). `Step` gains a `failed` state, with a cross and a "Failed:" label for screen readers (`failedLabel`). New recipes: `Patterns/Approval` (waiting, in progress, done, failed; on a phone the Approve and Decline buttons stack, each the full width), the screens the MCP front door's approval page and any other owner approval are built from, and `Tankster/Outcome`. The agent guide gains rule 13 (looks belong to the design system, behaviour to the product) and rule 14 (every flow ends on an outcome: the page moves focus to its heading and keeps the `role="status"` region in place, updating it in place); "An outcome is a heading" says a page that closes itself waits at least 20 seconds and says so once inside the status region.

### Patch Changes

- Updated dependencies [b5a46b0]
- Updated dependencies [b5a46b0]
- Updated dependencies [48b5f05]
- Updated dependencies [86fe9e9]
  - @tanksterai/css@1.1.0

## 1.0.2

### Patch Changes

- Updated dependencies [50dc9e8]
  - @tanksterai/css@1.0.2

## 1.0.1

### Patch Changes

- 1244ff7: Update `lucide-react` from 1.61.0 to 1.64.0. No component's icons, props or markup change.
- @tanksterai/css@1.0.1

## 1.0.0

### Major Changes

- 5019045: First release of Tankster UI · Ember Glass as three packages: `@tanksterai/tokens` (DTCG 2025.10 source built with Style Dictionary to tokens.css, the `--tk-*` migration aliases in tankster.css, tokens.json and SHA256SUMS), `@tanksterai/css` (one pre-compiled stylesheet, self-hosted Geist fonts, a Tailwind theme, HTML recipes, head recipes, the `@tanksterai/css/jsonld` helper and the agent guide) and `@tanksterai/react` (the React 19 components on Base UI). Adds the Dialog, Meter, Steps, the orbit chip, field error states and the solid danger button, and the success, raised-surface, divider and solid-danger roles with the spacing, radius and motion scales from design-tokens.

### Patch Changes

- Updated dependencies [5019045]
  - @tanksterai/css@1.0.0
