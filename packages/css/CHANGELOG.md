# @tanksterai/css

## 1.2.0

### Minor Changes

- bcc9c84: Patterns/Approval v2: an approval page explains itself (TanksterAI/design-system#27).
  
  - New components: `RiskChip` (low, medium, high, in words), `ActionCard` with `ActionCardHeader`, `ActionCardTitle`, `ActionFacts` and `ActionFact` (a `tone` for the cost and the undo), `ClaimQuote` (an agent's reason or answer, labelled as a claim), `AiCheck` (match, partial, mismatch, unavailable, always labelled "AI check: verify against the facts above"), `Collapsible` (the native `<details>`, closed by default), `CodeBlock` (pretty JSON that wraps), `ShortId` and `shortenId` (long IDs shortened in the middle, with copy) and `KeyValueTable` (headers).
  - New token: `font-family.voice` (`--font-voice`), the voice of a quoted claim.
  - Patterns/Approval: Waiting now leads with the action card, the claims and the collapsed request details, with Ask beside Approve and Decline; new stories Card, Card with mismatch, Ask thread, Unknown operation and History row.
  - Rule 15 in the agent guide: an approval leads with what will happen, in words.

## 1.1.0

### Minor Changes

- b5a46b0: A favicon, the browser toolbar's colour and a pending state for forms.
  
  - **`dist/favicon.svg`** (exported as `@tanksterai/css/favicon.svg`): the Tankster mark exactly as the `Mark` component renders it, filled from the tokens as sRGB hex (so every browser draws it) and following the system theme. It is generated at build, so `mark.tsx` stays the mark's one source, and the build fails on any element or attribute in the mark it cannot copy. The mark is provisional until the Tankster AI logo is final; changing it in `mark.tsx` changes the favicon.
  - **Both head recipes** link `{{assets}}/favicon.svg` and set `<meta name="theme-color">` for the dark and light themes (the background role as sRGB hex). Serve `dist/favicon.svg` at `{{assets}}/favicon.svg`, and under a nonce-only CSP allow it with `img-src 'self'`.
  - **`form[aria-busy="true"]`**: its buttons show the progress cursor, and the inactive ones fade. The page's own script sets `aria-busy="true"` on the form and `aria-disabled="true"` on its submit buttons at submit (not `disabled`, so the submitter's name and value are still sent), ignores a second submit, and clears both on `pageshow` when `event.persisted` and when the request fails; only an inactive button fades, so a faded button is always one WCAG exempts from the contrast minimum. The agent guide says how.
- 48b5f05: Outcomes, and a pattern for approvals. A flow that changes something now ends on an unmistakable result instead of a greyed-out button: the new `Outcome` component (a large icon in a tinted ring, a heading and what happened, in `success`, `danger`, `warning` and `neutral` tones; `level` sets the heading level; the title has `tabIndex={-1}` and no focus ring, so the page can focus it after a press, as what a screen reader announces). `Alert` gains a `success` variant and `StatusIndicator` a `success` tone, for an outcome the person wanted (`signal` stays the live mint). `Step` gains a `failed` state, with a cross and a "Failed:" label for screen readers (`failedLabel`). New recipes: `Patterns/Approval` (waiting, in progress, done, failed; on a phone the Approve and Decline buttons stack, each the full width), the screens the MCP front door's approval page and any other owner approval are built from, and `Tankster/Outcome`. The agent guide gains rule 13 (looks belong to the design system, behaviour to the product) and rule 14 (every flow ends on an outcome: the page moves focus to its heading and keeps the `role="status"` region in place, updating it in place); "An outcome is a heading" says a page that closes itself waits at least 20 seconds and says so once inside the status region.

### Patch Changes

- b5a46b0: Everything clickable shows the pointer. Tailwind 4's preflight leaves buttons on the browser's default arrow, and shadcn/ui's components do not add it back, so buttons, switches and other controls looked inert. The base layer now gives every enabled button, `[role="button"]`, switch, tab, menu item and option, `<summary>`, `<select>`, checkbox, radio, file and colour input, and any label wrapping a checkbox or radio, `cursor: pointer` and `touch-action: manipulation` (no double-tap zoom on a control). The same controls, and any other input or text area, get `cursor: not-allowed` when they are `disabled` or `aria-disabled="true"`, and a file input's button follows its input. A disabled `Button` from `@tanksterai/react` keeps shadcn/ui's `pointer-events: none`, so the pointer passes through it to whatever is underneath. Utilities still win, so `cursor-grab` or `cursor-not-allowed` on an element keeps working. Agent guide rule 12.
- 86fe9e9: The stylesheet takes its classes only from the components, the stories and the recipes. Tailwind was also scanning the package's own README, agent guide and changelog, and turned words in them into utilities: the changelog's mention of `cursor-grab` and `cursor-not-allowed` would have shipped both in 1.1.0 and in its public API. Nothing a component, story or recipe uses changes; the compiled stylesheet is byte for byte what it was before the changelog was written.

## 1.0.2

### Patch Changes

- 50dc9e8: Keep Geist and the 16 px base on Chrome extension pages. Chrome injects `body { font-family: …; font-size: 75% }` into every extension page as an unlayered stylesheet, which beat the base layer's body type, so browser-relay's popup and settings page showed Chrome's UI font at 12 px. `tankster.css` now restates the body's font family and size outside its layers. Pages that do not set type on `<body>` render the same as before. A type utility on `<body>`, or a product's own `body` font or size rule, now loses to it: set type on a wrapper inside `<body>` (the agent guide says so).

## 1.0.1

No changes in this release.

## 1.0.0

### Major Changes

- 5019045: First release of Tankster UI · Ember Glass as three packages: `@tanksterai/tokens` (DTCG 2025.10 source built with Style Dictionary to tokens.css, the `--tk-*` migration aliases in tankster.css, tokens.json and SHA256SUMS), `@tanksterai/css` (one pre-compiled stylesheet, self-hosted Geist fonts, a Tailwind theme, HTML recipes, head recipes, the `@tanksterai/css/jsonld` helper and the agent guide) and `@tanksterai/react` (the React 19 components on Base UI). Adds the Dialog, Meter, Steps, the orbit chip, field error states and the solid danger button, and the success, raised-surface, divider and solid-danger roles with the spacing, radius and motion scales from design-tokens.
