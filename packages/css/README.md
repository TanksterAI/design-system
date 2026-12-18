# @tanksterai/css

Tankster UI · Ember Glass as one pre-compiled stylesheet. Products need neither Tailwind nor React.

| Path | What |
| --- | --- |
| `dist/tankster.css` | Tokens, the `--tk-*` aliases, glass, every component class, theme switching, the reduced-motion and forced-colours rules, and `--tankster-ui-version` |
| `dist/fonts.css`, `dist/fonts/` | Geist and Geist Mono, self-hosted woff2 with `font-display: swap`, and both SIL OFL licence texts |
| `dist/theme.css` | The Tailwind 4 theme, for apps that use Tailwind (tokens inlined) |
| `dist/favicon.svg` (`@tanksterai/css/favicon.svg`) | The Tankster mark as the `Mark` component draws it, filled from the tokens and following the system theme. Serve it with the rest of `dist/` (the head recipes link `{{assets}}/favicon.svg`); under a nonce-only CSP allow it with `img-src 'self'` |
| `dist/recipes/` | Static markup for every component and pattern (rendered from the React components), the private and public `<head>` recipes, JSON-LD templates, a page shell, and `recipes.json` |
| `dist/ui-checks.mjs` (`@tanksterai/css/ui-checks`) | The layout and accessibility checks the recipe gate runs, for a product's own Playwright tests: `defineUiChecks(test, expect, { routes })` checks every route at 320, 412 and 1280 px; `checkLayout(page)` and `checkAccessibility(page)` (needs `@axe-core/playwright`) for one page; `layoutProblems(options)` and `finishAnimations(root)` run in the page. No dependencies |
| `dist/jsonld.mjs` (`@tanksterai/css/jsonld`) | `jsonLd(value)` and `jsonLdScript(value, nonce)`: JSON-LD escaped so it can sit inside a `<script>` element, for the public head recipe. No dependencies |
| `AGENTS.md` | The agent guide for this version: which package each kind of product installs, every token, class, component and recipe, and the rules |
| `dist/SHA256SUMS` | Hashes of everything in `dist/` |

Private, on GitHub Packages. Source-available, not open source: see LICENSE and NOTICE (the fonts: SIL OFL 1.1).

## The logo kit

`@tanksterai/css/brand/*` holds the Tankster AI logo and the twelve product logos. `brand/index.json` lists every
file and what it is for.

- `brand/svg/master/`: the lightning T (`mark.svg`, plus one-colour `mark-ember`, `mark-white`, `mark-black`), the
  lockup with the T as the first letter (`lockup.svg`), `stacked.svg`, the two tile-as-T extras, the dark glass
  `tile.svg`, and the avatars (`avatar-square.svg`, circle-safe; `avatar-circle.svg`).
- `brand/svg/products/<product>/`: `symbol.svg` (the product's symbol on the tile) and `lockup.svg` (symbol, then
  TANKSTER with the lightning T, over the product name).
- Every still has an `-animated.svg` twin where motion is wanted. Use it through `<img>`: it never runs script,
  and under `prefers-reduced-motion` it shows the still.
- `brand/png/`: favicons (16, 32, 48; the mark alone), `apple-touch-icon-180.png`, `icon-192.png`, `icon-512.png`,
  the avatars at 800 px and `og-1200x630.png`.

Never redraw, recolour or rearrange these: use the file whose job fits. The house line in a product lockup is
always smaller than the product name.
