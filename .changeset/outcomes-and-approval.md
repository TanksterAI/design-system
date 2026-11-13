---
"@tanksterai/css": minor
"@tanksterai/react": minor
---

Outcomes, and a pattern for approvals. A flow that changes something now ends on an unmistakable result instead of a greyed-out button: the new `Outcome` component (a large icon in a tinted ring, a heading and what happened, in `success`, `danger`, `warning` and `neutral` tones; `level` sets the heading level). `Alert` gains a `success` variant and `StatusIndicator` a `success` tone, for an outcome the person wanted (`signal` stays the live mint). `Step` gains a `failed` state, with a cross and a "Failed:" label for screen readers (`failedLabel`). New recipes: `Patterns/Approval` (waiting, in progress, done, failed), the screens the MCP front door's approval page and any other owner approval are built from, and `Tankster/Outcome`. The agent guide gains rule 13 (looks belong to the design system, behaviour to the product) and rule 14 (every flow ends on an outcome: the page moves focus to its heading, keeps the `role="status"` region in place for later changes, and a page that closes itself waits at least 20 seconds).
