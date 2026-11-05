# @tanksterai/css

## 1.0.2

### Patch Changes

- 50dc9e8: Keep Geist and the 16 px base on Chrome extension pages. Chrome injects `body { font-family: …; font-size: 75% }` into every extension page as an unlayered stylesheet, which beat the base layer's body type, so browser-relay's popup and settings page showed Chrome's UI font at 12 px. `tankster.css` now restates the body's font family and size outside its layers. Pages that do not set type on `<body>` render the same as before. A type utility on `<body>`, or a product's own `body` font or size rule, now loses to it: set type on a wrapper inside `<body>` (the agent guide says so).

## 1.0.1

No changes in this release.

## 1.0.0

### Major Changes

- 5019045: First release of Tankster UI · Ember Glass as three packages: `@tanksterai/tokens` (DTCG 2025.10 source built with Style Dictionary to tokens.css, the `--tk-*` migration aliases in tankster.css, tokens.json and SHA256SUMS), `@tanksterai/css` (one pre-compiled stylesheet, self-hosted Geist fonts, a Tailwind theme, HTML recipes, head recipes, the `@tanksterai/css/jsonld` helper and the agent guide) and `@tanksterai/react` (the React 19 components on Base UI). Adds the Dialog, Meter, Steps, the orbit chip, field error states and the solid danger button, and the success, raised-surface, divider and solid-danger roles with the spacing, radius and motion scales from design-tokens.
