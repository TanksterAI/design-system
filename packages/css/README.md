# @tanksterai/css

Tankster UI · Ember Glass as one pre-compiled stylesheet. Products need neither Tailwind nor React.

| Path | What |
| --- | --- |
| `dist/tankster.css` | Tokens, the `--tk-*` aliases, glass, every component class, theme switching, the reduced-motion and forced-colours rules, and `--tankster-ui-version` |
| `dist/fonts.css`, `dist/fonts/` | Geist and Geist Mono, self-hosted woff2 with `font-display: swap`, and both SIL OFL licence texts |
| `dist/theme.css` | The Tailwind 4 theme, for apps that use Tailwind (tokens inlined) |
| `dist/transitions.css` | Page-to-page transitions, opt in, for a multi-page site: import after `theme.css` (or `tankster.css`) and name the main region `view-transition-name: page`. Never in an app |
| `dist/favicon.svg` (`@tanksterai/css/favicon.svg`) | The Tankster AI logo's lightning T, for browser tabs: the logo kit's `brand/svg/master/small/small-32.svg`, with the same colours in dark and light tabs. Serve it with the rest of `dist/` (the head recipes link `{{assets}}/favicon.svg`); under a nonce-only CSP allow it with `img-src 'self'` |
| `dist/recipes/` | Static markup for every component and pattern (rendered from the React components), the private and public `<head>` recipes, JSON-LD templates, a page shell, and `recipes.json` |
| `dist/ui-checks.mjs` (`@tanksterai/css/ui-checks`) | The layout and accessibility checks the recipe gate runs, for a product's own Playwright tests: `defineUiChecks(test, expect, { routes })` checks every route at 320, 412 and 1280 px; `checkLayout(page)` and `checkAccessibility(page)` (needs `@axe-core/playwright`) for one page; `layoutProblems(options)` and `finishAnimations(root)` run in the page. No dependencies |
| `dist/jsonld.mjs` (`@tanksterai/css/jsonld`) | `jsonLd(value)` and `jsonLdScript(value, nonce)`: JSON-LD escaped so it can sit inside a `<script>` element, for the public head recipe. No dependencies |
| `AGENTS.md` | The agent guide for this version: which package each kind of product installs, every token, class, component and recipe, and the rules |
| `dist/SHA256SUMS` | Hashes of everything in `dist/` |

Private, on GitHub Packages. Source-available, not open source: see LICENSE and NOTICE (the fonts: SIL OFL 1.1).

## The logo kit

`@tanksterai/css/brand/*` holds the Tankster AI logo and eighteen product logos. `brand/index.json` lists every
file in the package (its path under `brand/`) and what it is for.

- `brand/svg/master/`: the lightning T (`mark.svg`, plus one-colour `mark-ember`, `mark-white`, `mark-black`), the
  lockup with the T as the first letter (`lockup.svg`), `stacked.svg`, the dark glass `tile.svg`, and the avatars
  (`avatar-square.svg`, circle-safe; `avatar-circle.svg`).
- `brand/svg/products/<product>/`: `symbol.svg` (the product's symbol on the tile) and `lockup.svg` (symbol, then
  TANKSTER with the lightning T, over the product name).
- Beside the stills:
  - `light/`: the mark, the lockup, the stacked logo and the product lockups for white and pale pages. The letters turn dark; the colour blend stays the same.
  - small sizes, in both folders: `master/small/small-16.svg`, `-24` and `-32` (and one-colour ones), and each product's
    `symbol-16.svg`, `symbol-24.svg` and `symbol-32.svg`. They are the same drawing, scaled; no size is redrawn.
- `brand/svg/master/once/` (and `light/once/`): the company logo, moving. It plays its lightning once, then rests. Use it
  through `<img>`: it never runs script, and under `prefers-reduced-motion` it shows the still.
- `brand/once/products/<product>/lockup.svg` (and `light/lockup.svg`): each product lockup, moving. It plays its
  lightning once, then rests on the still after 5 to 6 seconds, and shows the still under `prefers-reduced-motion`. Each
  is several hundred kB before compression (about 50 kB gzipped), so fetch one only when it is about to play. Motion that
  starts by itself must not last more than five seconds without a way to stop it (WCAG 2.2.2).
- `brand/png/`: favicons (16, 24, 32, 48 and `favicon.ico`; the mark alone), `apple-touch-icon-180.png`,
  `icon-192.png`, `icon-512.png`, the avatars at 800 px and `og-1200x630.png`. The SVG favicon is `dist/favicon.svg`;
  serve `favicon.ico` at `/favicon.ico` too where old browsers matter.

Parts of four folders live in this repository and are left out of the package. Each has an `index.json` giving every file's use.

- `src/brand/once/products/<product>/symbol.svg`: the products' moving symbols, playing once. A page that wants one
  copies the file it needs. (The moving lockups ship: see `brand/once/`.)
- `src/brand/loop/`: the moving logos, repeating.
- `src/brand/motion/`: the moving logos as MP4, once and loop, for dark and light pages, with a GIF of the lockup that
  plays once. Unlike the SVGs, these cannot follow `prefers-reduced-motion`: show the still there yourself.
- `src/brand/platforms/`: avatars and covers sized for Slack, Linear, Sentry, GitHub, Discord, Notion, LinkedIn, X and
  YouTube.

### Swapping a still for its moving file

A moving logo has a larger canvas than its still, because the lightning reaches past the logo. At the same width the logo
would come out smaller, so give each file its own size:

| Company logo (dark and light) | Still canvas | Moving canvas | Still's top left corner on the moving canvas |
| --- | --- | --- | --- |
| `lockup.svg` | 858 × 170 | 1248 × 246 | 206, 35 |
| `stacked.svg` | 571 × 250 | 843 × 442 | 136, 110 |
| `tile.svg` | 256 × 256 | 660 × 660 | 202, 202 |

To line them up, use one scale for both. For a still shown `w` wide, scale = `w` ÷ its canvas width; show the moving file
at its canvas width × scale, and move it left and up by the corner × scale. A lockup shown 429 px wide has the scale 0.5:
its moving file is 624 × 123 px, moved 103 px left and 17.5 px up. Set both the
width and the height: the files' own sizes are rounded, so with a width alone the logo can shift by a pixel or two. Leave
room round it, or let it overlap what is empty.

`once/tile-contained.svg` keeps the still's 256 × 256 canvas, and so does every product's moving symbol: swap those as they
are. A product's moving lockup keeps the still's coordinates; its corner is the first two numbers of its `viewBox`, without
the minus signs.

Which to use:

- The bare T in browser tabs (the favicons) and wherever a name sits beside it.
- The tile only where the logo stands alone (app and home-screen icons, avatars); the circle only for avatars.
- The `light/` file on a white or pale page, the plain one on a dark page. A product's symbol keeps its dark tile on both.
- One moving logo on a screen, and one that plays once on a page: a logo that repeats beside text draws the eye away from it.
  Even a file that plays once runs for more than five seconds, so beside other content give people a way to pause or
  hide it (WCAG 2.2.2).
- Never redraw, recolour or rearrange a logo, or redraw it for a small size: use the file whose job fits. The house line
  in a product lockup is always smaller than the product name.

The files are generated by Tankster AI's private logo generator; changes to the logo come from there, never by hand.
