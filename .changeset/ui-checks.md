---
"@tanksterai/tokens": minor
"@tanksterai/react": minor
"@tanksterai/css": minor
---

`@tanksterai/css/ui-checks`: the layout gate's checks, for every product's own pages. `defineUiChecks(test, expect, { routes })` writes Playwright tests that check each route at 320, 412 and 1280 px for layout and for axe's WCAG 2.2 AA rules. The layout checks:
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
