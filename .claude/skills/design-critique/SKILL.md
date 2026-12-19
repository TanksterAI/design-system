---
name: design-critique
description: Use to critique, audit or polish an existing screen, recipe or story in this repo or a product built on it. Produces measured, ranked findings across hierarchy, cognitive load, usability heuristics and accessibility.
---

# Design critique

Every finding carries a measurement or a verbatim quote. Say "could not verify" when you cannot measure; a confident wrong finding costs more than an honest gap.

## Two passes, kept apart
1. **Design pass**: look at the screenshots first, before any tool output, so scan results do not anchor you. Answer: what draws the eye first, is the reading order right, what is the primary action, does the structure fit the content.
2. **Mechanical pass**: run the gates (`npm run test:recipes`, `defineUiChecks` in products) and read their output. A clean run is a floor, not proof of good design.
Then reconcile and note what each pass caught alone.

## Cognitive load checklist (count the failures)
Single focus; chunking (about 4 items per group); grouping; visual hierarchy; one decision at a time; minimal choices (about 4 visible options); no memory bridge between screens; progressive disclosure. 0-1 failures is low load, 2-3 address soon, 4 or more is critical.

## Heuristics (score 0-4 each, honestly)
Visibility of system status; match with the real world; user control and freedom; consistency and standards; error prevention; recognition over recall; flexibility and efficiency; aesthetic and minimal design; help users recover from errors; help and documentation. Never collapse these into one score; report per heuristic.

## Accessibility
Cite the WCAG 2.2 success criterion with the measured value and threshold (1.4.3, 1.4.11, 2.4.7, 2.5.8, 4.1.2). Check keyboard order, focus visibility at every stop, names and roles, forced colours, reduced motion and transparency, 200% zoom, 320 px reflow.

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
