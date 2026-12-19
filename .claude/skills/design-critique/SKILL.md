---
name: design-critique
description: Use to critique, audit or polish an existing screen, recipe or story in this repo or a product built on it. Produces measured, ranked findings across hierarchy, cognitive load, usability heuristics and accessibility.
---

# Design critique

Every finding carries a measurement or a verbatim quote. Say "could not verify" when you cannot measure; a confident wrong finding costs more than an honest gap.

## Two passes, kept apart
1. **Design pass**: look at the screenshots first, before any tool output, so scan results do not anchor you. Answer: what draws the eye first, is the reading order right, what is the primary action, does the structure fit the content.
2. **Mechanical pass**: run the gates (`npm run test:recipes`, `defineUiChecks` in products) and read their output. Passing gates only rules out known failures; it says nothing about whether the design is good.
Then reconcile and note what each pass caught alone.

## Cognitive load checklist (count the failures)
Single focus; chunking (about 4 items per group); grouping; visual hierarchy; one decision at a time; minimal choices (about 4 visible options); no memory bridge between screens; progressive disclosure. 0-1 failures is low load, 2-3 address soon, 4 or more is critical.

## Heuristics (score 0-4 each, honestly)
Visibility of system status; match with the real world; user control and freedom; consistency and standards; error prevention; recognition over recall; flexibility and efficiency; aesthetic and minimal design; help users recover from errors; help and documentation. Never collapse these into one score; report per heuristic.

## Accessibility
Cite the WCAG 2.2 success criterion with the measured value and threshold (1.4.3, 1.4.11, 2.4.7, 2.5.8, 4.1.2). Check keyboard order, focus visibility at every stop, names and roles, forced colours, reduced motion and transparency, 200% zoom, 320 px reflow.

## Review procedure
1. Read the diff and the neighbouring screens so you judge consistency, not taste.
2. Do the design pass, then the mechanical pass.
3. Draft findings, then run the false-positive filter below.
4. Rank by severity, then by impact over effort.

## False-positive filter
Drop a finding if: a ratified decision already covers it; it has no measurement and no user harm; a token, recipe or gate already produces it, so the fix belongs upstream; or you could not reproduce it in both themes at 320 and 1280 px. Keep dropped items as one-line "considered, not raised" notes.

## Approval bar
Approve when no P0 or P1 remains, the gates pass, and every new look came through the design system with its contrast pairings. Otherwise request changes and list blockers first. P3 never blocks.

## WCAG 2.2 additions
Focus not obscured (2.4.11): Tab with sticky layers showing. Dragging (2.5.7): single-pointer alternative exists. Target size (2.5.8): 24 px. Consistent help (3.2.6): same place on every screen. Redundant entry (3.3.7): never ask twice. Accessible authentication (3.3.8): no cognitive test, paste works.

## Forms and errors
Visible label, correct `autocomplete`, errors beside the field with the fix and `aria-describedby`, focus to the first error, input kept, summary linking to fields, no per-keystroke validation.

## State coverage
Check pending, stale (age shown), unavailable (reason and retry), zero (what is empty, next action), dirty, in flight and read-only. A zero shown where data is pending or unavailable is a P1 (it misleads).

## Dialogs and rotation
A dialog moves focus in, traps it, closes on Escape, and returns focus to its opener; the safe choice has initial focus. Auto-rotating content has a visible pause control, stops on focus and hover, and does not auto-advance under reduced motion.

## Ratified decisions
Decisions already made, with reasons and date, are recorded in the PR description or the design-system docs. Cite the record instead of reopening them; reopen only with new evidence.

## Severity
P0 blocks a task or misleads; P1 is an AA failure or broken state; P2 is friction with a workaround; P3 is polish. Order the fix list by impact over effort.

## Format
```
NN . [P0-P3] . location
Claim as a statement.
EVIDENCE: number or quote
FIX: the concrete change
```
Add a short "What works" list, measured, so settled things are not re-opened. End with "Where to start", ranked.
