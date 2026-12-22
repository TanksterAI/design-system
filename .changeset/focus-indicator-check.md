---
"@tanksterai/tokens": minor
"@tanksterai/css": minor
"@tanksterai/react": minor
---

Add `checkFocusIndicators` to `@tanksterai/css/ui-checks`, and an opt-in `focus` option to `defineUiChecks` (off by default; pass `true` or `{ maxStops }`). It presses Tab through each route and compares every stop before and after focus: it fails a stop whose focus adds no outline, ring or opaque border change, one painted below 85% opacity (this check's threshold), one under 3:1 against the surface beside it, or one whose colour it cannot parse. The walk follows open shadow roots and same-origin frames, counts a date or time input as one stop, and reports a cross-origin frame as not checked. It reports when `maxStops` ends the walk early; `maxStops` must be a positive integer. Products that want the check add `focus: true` after they move to this release.
