---
"@tanksterai/tokens": minor
"@tanksterai/css": minor
"@tanksterai/react": minor
---

Add `checkFocusIndicators` to `@tanksterai/css/ui-checks`, and a `focus` option to `defineUiChecks` (on by default): it presses Tab through each route and fails any stop that shows no focus indicator, or one painted below 85% opacity, which cannot reach 3:1. Products that run `defineUiChecks` get it when they move to this release.
