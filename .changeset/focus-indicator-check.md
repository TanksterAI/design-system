---
"@tanksterai/tokens": minor
"@tanksterai/css": minor
"@tanksterai/react": minor
---

Add `checkFocusIndicators` to `@tanksterai/css/ui-checks`, and an opt-in `focus` option to `defineUiChecks` (off by default; pass `true` or `{ maxStops }`). It presses Tab through each route and compares every stop before and after focus: it fails a stop whose focus adds no outline, ring or opaque border change, one painted below 85% opacity (which cannot reach 3:1), or one whose colour it cannot parse. It reports when `maxStops` ends the walk early; `maxStops` must be a positive integer. Products that want the check add `focus: true` after they move to this release.
