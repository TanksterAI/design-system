# CLAUDE.md: design-system

Naming and infrastructure conventions are defined canonically in the Tankster AI project doc `claude/infrastructure-conventions.md`. Do not keep a separate copy here. The design decisions behind this repo (Ember Glass, the stack, the hosting) are in `claude/tankster-ui-redesign-2026-10-25.md`.

## Rules

- **Tokens are the only source of colour.** Every colour is an OKLCH role in `src/styles/tokens.css`, defined for dark (`:root, .dark`) and light (the `prefers-color-scheme: light` block and `.light`, which must stay identical). Components use roles through Tailwind (`bg-primary`, `text-muted-foreground`), never palette classes, hex, `rgb()` or `oklch()` literals. `test/source-rules.test.ts` enforces this; system colours are allowed only inside `forced-colors` blocks.
- **Every role a product reads must pass the contrast contract** in `test/contrast.test.ts`: text 4.5:1 and control edges 3:1, composited over glass on the brightest glow, in both themes, and every value inside the sRGB gamut. Adding a role means adding its pairings there. A pairing below its minimum is a failing test, not a judgement call.
- **Glass must degrade to opaque.** Anything translucent needs an opaque fallback for `@supports not (backdrop-filter)`, `prefers-reduced-transparency`, `prefers-contrast: more` and `forced-colors`. Use the `glass` and `glass-inset` utilities rather than re-implementing them.
- **No inline styles, and complete server markup.** Products render these components with `renderToString` under a nonce-only CSP that blocks `style` attributes, often without hydrating. No component, and no dependency it renders, may emit a `style` attribute or rely on a client-side effect for its name or behaviour. `test/ssr.test.tsx` renders every export and must cover any new one. Express variation with classes (see `DELAYS` in `code-display.tsx`).
- **Text and controls sit on a surface:** the background, glass, glass-inset or popover. The ambient backdrop is decoration that only ever sits behind glass, and the contrast contract does not cover text on it. Stories get a glass panel automatically; a story that brings its own surface sets `parameters: { surface: "none" }`.
- **Motion stops under `prefers-reduced-motion`.** The global rule in `globals.css` covers CSS animations; anything driven from JavaScript must check the media query itself.
- **Components follow shadcn/ui's Base UI sources** (`apps/v4/registry/bases/base/ui/` in `shadcn-ui/ui`): same structure, `data-slot` attributes and props, restyled with Ember Glass roles. Exception: `Switch` is a native checkbox with `role="switch"`, because Base UI's renders an inline style and names itself only on the client. Use plain Tailwind variants (`data-[orientation=horizontal]:`), not the custom ones from shadcn's own stylesheet (`data-horizontal:`), which this system does not load. Focus rings use `outline-hidden`, never `outline-none`, so forced-colours mode still shows focus. Library files import each other by relative path (no `@/` alias) so a vendored copy works anywhere; stories may use `@/`.
- **Every component has stories, and every story is a test.** `npm run test:stories` renders each one in Chromium in dark, light, both with `prefers-contrast: more`, and under forced colours, fails on any axe violation (`parameters.a11y.test = "error"`) and runs play functions. Interactive components need a play function that exercises them by role and name.
- **Exact versions, always the latest.** Dependencies are pinned exactly in `package.json`, with no committed lockfile (org convention). Storybook packages share one version, as do Vitest and its browser provider.
- Products vendor the library with `npm run vendor -- <folder>`. Changing a role, a component's props or a class a product may rely on is a breaking change for every product until it re-vendors: bump `version` (minor for additions, major for renames or removals).

## Commands

- `npm run typecheck`, `npm test` (unit: contrast contract, source rules, server rendering, vendoring)
- `npm run test:stories` (needs Chromium: `npx playwright install chromium`, or set `CHROMIUM_PATH`)
- `npm run storybook`, `npm run build-storybook`
- Deploys (once connected): Cloudflare Workers Builds runs `npm run build-storybook` and `npx wrangler deploy` on pushes to `main`. Never deploy by hand with personal credentials, and never set `workers_dev` to true before the Cloudflare Access application for the hostname exists.
