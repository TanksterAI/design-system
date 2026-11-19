---
"@tanksterai/tokens": minor
"@tanksterai/css": minor
"@tanksterai/react": minor
---

Patterns/Approval v2: an approval page explains itself (TanksterAI/design-system#27).

- New components: `RiskChip` (low, medium, high, in words), `ActionCard` with `ActionCardHeader`, `ActionCardTitle`, `ActionFacts` and `ActionFact` (a `tone` for the cost and the undo), `ClaimQuote` (an agent's reason or answer, labelled as a claim), `AiCheck` (match, partial, mismatch, unavailable, always labelled "AI check: verify against the facts above"), `Collapsible` (the native `<details>`, closed by default), `CodeBlock` (pretty JSON that wraps), `ShortId` and `shortenId` (long IDs shortened in the middle, with copy) and `KeyValueTable` (headers).
- New token: `font-family.voice` (`--font-voice`), the voice of a quoted claim.
- Patterns/Approval: Waiting now leads with the action card, the claims and the collapsed request details, with Ask beside Approve and Decline; new stories Card, Card with mismatch, Ask thread, Unknown operation and History row.
- Rule 15 in the agent guide: an approval leads with what will happen, in words.
