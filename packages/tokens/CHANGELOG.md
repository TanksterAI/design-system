# @tanksterai/tokens

## 1.2.0

### Minor Changes

- bcc9c84: Patterns/Approval v2: an approval page explains itself (TanksterAI/design-system#27).
  
  - New components: `RiskChip` (low, medium, high, in words), `ActionCard` with `ActionCardHeader`, `ActionCardTitle`, `ActionFacts` and `ActionFact` (a `tone` for the cost and the undo), `ClaimQuote` (an agent's reason or answer, labelled as a claim), `AiCheck` (match, partial, mismatch, unavailable, always labelled "AI check: verify against the facts above"), `Collapsible` (the native `<details>`, closed by default), `CodeBlock` (pretty JSON that wraps), `ShortId` and `shortenId` (long IDs shortened in the middle, with copy) and `KeyValueTable` (headers).
  - New token: `font-family.voice` (`--font-voice`), the voice of a quoted claim.
  - Patterns/Approval: Waiting now leads with the action card, the claims and the collapsed request details, with Ask beside Approve and Decline; new stories Card, Card with mismatch, Ask thread, Unknown operation and History row.
  - Rule 15 in the agent guide: an approval leads with what will happen, in words.

## 1.1.0

No changes in this release.

## 1.0.2

No changes in this release.

## 1.0.1

No changes in this release.

## 1.0.0

### Major Changes

- 5019045: First release of Tankster UI · Ember Glass as three packages: `@tanksterai/tokens` (DTCG 2025.10 source built with Style Dictionary to tokens.css, the `--tk-*` migration aliases in tankster.css, tokens.json and SHA256SUMS), `@tanksterai/css` (one pre-compiled stylesheet, self-hosted Geist fonts, a Tailwind theme, HTML recipes, head recipes, the `@tanksterai/css/jsonld` helper and the agent guide) and `@tanksterai/react` (the React 19 components on Base UI). Adds the Dialog, Meter, Steps, the orbit chip, field error states and the solid danger button, and the success, raised-surface, divider and solid-danger roles with the spacing, radius and motion scales from design-tokens.
