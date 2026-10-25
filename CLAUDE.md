# CLAUDE.md: design-system

Naming and infrastructure conventions are defined canonically in the Tankster AI project doc `claude/infrastructure-conventions.md`. Do not keep a separate copy here. The design decisions behind this repo (Ember Glass, the stack, the hosting) are in `claude/tankster-ui-redesign-2026-10-25.md`.

## Rules

- **Tokens are the only source of colour.** Every colour is an OKLCH role in `src/styles/tokens.css`, defined for dark (`:root, .dark`) and light (the `prefers-color-scheme: light` block and `.light`, which must stay identical). Components use roles through Tailwind (`bg-primary`, `text-muted-foreground`), never palette classes, hex, `rgb()` or `oklch()` literals. `test/source-rules.test.ts` enforces this; system colours are allowed only inside `forced-colors` blocks.
- **Every role a product reads must pass the contrast contract** in `test/contrast.test.ts`: text 4.5:1 and control edges 3:1, composited over glass on the brightest glow, in both themes, and every value inside the sRGB gamut. Adding a role means adding its pairings there. A pairing below its minimum is a failing test, not a judgement call.
- **Glass must degrade to opaque.** Anything translucent needs an opaque fallback for `@supports not (backdrop-filter)`, `prefers-reduced-transparency`, `prefers-contrast: more` and `forced-colors`. Use the `glass` and `glass-inset` utilities rather than re-implementing them.
- **No inline styles in components.** Products ship a nonce-only CSP that blocks `style` attributes. Express variation with classes (see `DELAYS` in `code-display.tsx`).
- **Motion stops under `prefers-reduced-motion`.** The global rule in `globals.css` covers CSS animations; anything driven from JavaScript must check the media query itself.
- **Components follow shadcn/ui's Base UI sources** (`apps/v4/registry/bases/base/ui/` in `shadcn-ui/ui`): same structure, `data-slot` attributes and props, restyled with Ember Glass roles. Library files import each other by relative path (no `@/` alias) so a vendored copy works anywhere; stories may use `@/`.
- **Every component has stories, and every story is a test.** `npm run test:stories` renders each one in Chromium in dark, light and both with `prefers-contrast: more`, fails on any axe violation (`parameters.a11y.test = "error"`) and runs play functions. Interactive components need a play function that exercises them by role and name.
- **Exact versions, always the latest.** Dependencies are pinned exactly in `package.json`, with no committed lockfile (org convention). Storybook packages share one version, as do Vitest and its browser provider.
- Products vendor the library with `npm run vendor -- <folder>`. Changing a role, a component's props or a class a product may rely on is a breaking change for every product until it re-vendors: bump `version` (minor for additions, major for renames or removals).

## Commands

- `npm run typecheck`, `npm test` (unit: contrast contract, source rules, vendoring)
- `npm run test:stories` (needs Chromium: `npx playwright install chromium`, or set `CHROMIUM_PATH`)
- `npm run storybook`, `npm run build-storybook`
- Deploys (once connected): Cloudflare Workers Builds runs `npm run build-storybook` and `npx wrangler deploy` on pushes to `main`. Never deploy by hand with personal credentials.
