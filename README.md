# Tankster UI · Ember Glass

The shared design system for Tankster AI's interfaces: the browser-relay popup and settings, the front-door consent and status pages, and what comes next.

- **Ember Glass** palette in OKLCH: warm charcoal ground, ember primary, a mint signal, frosted glass panels over soft ambient glows. Dark by default, with a matching light theme.
- **Geist** and **Geist Mono**, bundled locally through Fontsource (no font requests to a CDN).
- **[shadcn/ui](https://ui.shadcn.com) components on [Base UI](https://base-ui.com)**, styled with **[Tailwind CSS 4](https://tailwindcss.com)**, plus Tankster patterns: status indicator, fact list, pairing code display, setting rows, the mark and the ambient backdrop.
- **[Storybook 10](https://storybook.js.org)** for documentation, and as the test harness.

## Guarantees, all tested

| Guarantee | How |
| --- | --- |
| Text holds WCAG AA (4.5:1) and control edges 3:1, in both themes, on every surface text may sit on (background, glass over the brightest glow, glass-inset, popover), including tinted badges, alerts and hover states | `test/contrast.test.ts` converts every OKLCH token to sRGB and composites it, worst case |
| Every story passes axe in five modes: dark, light, both with `prefers-contrast: more`, and forced colours | Storybook's Vitest addon in real Chromium, `a11y.test = "error"`. Axe cannot measure contrast over live glass, so it measures it in the high-contrast runs, where glass is opaque; the contrast contract covers glass itself |
| Glass is never required: it turns opaque without `backdrop-filter`, with reduced transparency, more contrast or forced colours | the `glass` utility in `src/styles/globals.css`; the high-contrast story runs check the opaque path |
| Components render completely on the server: no inline styles from them or their dependencies, controls named and working without JavaScript (nonce-only CSP friendly) | `test/ssr.test.tsx` renders every export with `renderToString` |
| All motion stops under `prefers-reduced-motion` | one global rule in `globals.css` |
| No raw colours outside the tokens, no inline styles in the source | `test/source-rules.test.ts` |

## Develop

Node 26 (see `.nvmrc`), then:

```sh
npm install
npm run storybook         # http://localhost:6006
npm run typecheck
npm test                  # contrast contract, source rules, server rendering, vendoring
npm run test:stories      # every story in Chromium; needs `npx playwright install chromium`
npm run build-storybook
```

## Use it in a product

The repo is private, so products vendor it: `npm run vendor -- ../my-product/vendor/tankster-ui` copies the styles, components and utilities and writes a `VERSION` file (package version, content hash and file list). It refuses to replace a copy that was edited or has extra files unless you pass `--force`. See the Introduction page in Storybook for the CSS and import lines.

## Hosting

Storybook is served by an assets-only Cloudflare Worker (`wrangler.jsonc`) at `tankster-storybook.rishi-tank.workers.dev`, private behind the Cloudflare Access application "Tankster Storybook" (owner only). All of it runs on Cloudflare's free plans.

Workers Builds deploys it on each push to `main`. Its settings live in Cloudflare, so they are recorded here:

| Setting | Value |
| --- | --- |
| Worker | `tankster-storybook` (must match `name` in `wrangler.jsonc`) |
| Repository and production branch | `TanksterAI/design-system`, `main` |
| Root directory | `/` |
| Build command | `npm run build-storybook` |
| Deploy command | `npx wrangler deploy` |
| Preview builds | Off (the Worker has no preview URLs, and `wrangler preview` needs a `previews` block it does not have) |
| Build token | `browser-relay-builds` (account-scoped Workers deploy token) |

## Licence

[MIT](LICENSE)
