# @tanksterai/css

Tankster UI · Ember Glass as one pre-compiled stylesheet. Products need neither Tailwind nor React.

| Path | What |
| --- | --- |
| `dist/tankster.css` | Tokens, the `--tk-*` aliases, glass, every component class, theme switching, the reduced-motion and forced-colours rules, and `--tankster-ui-version` |
| `dist/fonts.css`, `dist/fonts/` | Geist and Geist Mono, self-hosted woff2 with `font-display: swap`, and both SIL OFL licence texts |
| `dist/theme.css` | The Tailwind 4 theme, for apps that use Tailwind (tokens inlined) |
| `dist/transitions.css` | Page-to-page transitions, opt in, for a multi-page site: import after `theme.css` (or `tankster.css`) and name the main region `view-transition-name: page`. Never in an app |
| `dist/favicon.svg` (`@tanksterai/css/favicon.svg`) | The Tankster mark as the `Mark` component draws it, filled from the tokens and following the system theme. Serve it with the rest of `dist/` (the head recipes link `{{assets}}/favicon.svg`); under a nonce-only CSP allow it with `img-src 'self'` |
| `dist/recipes/` | Static markup for every component and pattern (rendered from the React components), the private and public `<head>` recipes, JSON-LD templates, a page shell, and `recipes.json` |
| `dist/ui-checks.mjs` (`@tanksterai/css/ui-checks`) | The layout and accessibility checks the recipe gate runs, for a product's own Playwright tests: `defineUiChecks(test, expect, { routes })` checks every route at 320, 412 and 1280 px; `checkLayout(page)` and `checkAccessibility(page)` (needs `@axe-core/playwright`) for one page; `layoutProblems(options)` and `finishAnimations(root)` run in the page. No dependencies |
| `dist/jsonld.mjs` (`@tanksterai/css/jsonld`) | `jsonLd(value)` and `jsonLdScript(value, nonce)`: JSON-LD escaped so it can sit inside a `<script>` element, for the public head recipe. No dependencies |
| `AGENTS.md` | The agent guide for this version: which package each kind of product installs, every token, class, component and recipe, and the rules |
| `dist/SHA256SUMS` | Hashes of everything in `dist/` |

Private, on GitHub Packages. Source-available, not open source: see LICENSE and NOTICE (the fonts: SIL OFL 1.1).
