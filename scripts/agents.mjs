// Writes AGENTS.md into @tanksterai/css and @tanksterai/react, generated from api/public-api.json, the
// built tokens and the recipe index, so every Claude session building a Tankster frontend reads the
// rules for the version that product actually installed. A product's CLAUDE.md imports it with one
// line: @node_modules/@tanksterai/css/AGENTS.md
//
// Usage: node scripts/agents.mjs           write both copies
//        node scripts/agents.mjs --check   fail if either copy differs from a fresh generation
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"

const ROOT = path.resolve(import.meta.dirname, "..")
const read = (/** @type {string} */ p) => readFileSync(path.join(ROOT, p), "utf8")
export const TARGETS = ["packages/css/AGENTS.md", "packages/react/AGENTS.md"]

export function generate() {
  const api = JSON.parse(read("api/public-api.json"))
  const tokens = JSON.parse(read("packages/tokens/dist/tokens.json"))
  const recipes = JSON.parse(read("packages/css/dist/recipes/recipes.json"))
  const version = JSON.parse(read("packages/css/package.json")).version
  /** @param {string} s */
  const cell = (s) => String(s).replace(/\|/g, "\\|")
  /** @type {string[]} */
  const lines = []
  const push = (/** @type {string[]} */ ...l) => lines.push(...l)

  push(
    `# Tankster UI · Ember Glass: the agent guide (@tanksterai/css and @tanksterai/react ${version})`,
    "",
    "Generated from the built packages by scripts/agents.mjs in TanksterAI/design-system. Do not edit: it is replaced on every release. Storybook (behind Cloudflare Access) shows every component and recipe: https://tankster-storybook.rishi-tank.workers.dev",
    "",
    "## Which package to install",
    "",
    "| Kind of product | Install | How the styles reach the page |",
    "| --- | --- | --- |",
    "| A Worker rendering HTML strings (consent pages, APIs) | `@tanksterai/css` | Bundle `dist/tankster.css` as text into a nonce'd `<style>`, or serve it as a static asset where the CSP is `style-src 'self'`. Copy the markup from `dist/recipes/*.html`. Never render React on a Worker. |",
    "| A Chrome extension with no bundler | `@tanksterai/css` | The build copies `dist/tankster.css`, `dist/fonts.css` and `dist/fonts/` out of node_modules and checks them against `dist/SHA256SUMS`. Markup from the recipes. |",
    "| A React app | `@tanksterai/react` and `@tanksterai/css` | Import components from `@tanksterai/react`. Without Tailwind: import `@tanksterai/css/tankster.css` and `@tanksterai/css/fonts.css`. With Tailwind 4: `@import \"tailwindcss\"; @import \"@tanksterai/css/theme.css\";` and `@source \"../node_modules/@tanksterai/react/dist\";`. |",
    "| A Python server | nothing at runtime | A scheduled workflow fetches the pinned `@tanksterai/css` and opens a pull request updating `static/tankster.css` and `static/tankster.version`. The servers never hold a package token. |",
    "",
    "Every product's `.npmrc` maps only the scope: `@tanksterai:registry=https://npm.pkg.github.com`, and sets `ignore-scripts=true` (these packages need no install scripts). Pin exact versions and keep the three packages on the same version.",
    "",
    "## Rules",
    "",
    "1. **Glass always.** Panels use the `glass` class (and `glass-inset` inside it), in every product, the 360 px popup included. Glass turns opaque by itself without backdrop-filter, with reduced transparency, more contrast and forced colours: never re-implement it.",
    "   - Two more levels go with `glass`, which stays the default: `glass-surface` (no blur) for a panel that is part of the page and only needs the glass look, such as one of many in a long list, and `glass-modal` (the deepest blur, nearly opaque) for a dialog or sheet over a scrim. Never put one blurred level inside another: group rows on `glass-inset`. A segmented filter that is part of the page takes the surface level (`<Segmented level=\"surface\">`, or its `components-segmented--surface` recipe), so a slow machine redoes no blur while the spark moves over it.",
    "2. **No raw colours.** No hex, `rgb()`, `hsl()`, `oklch()` or named colours, and no Tailwind palette classes (`bg-red-500`). Use the roles below (`bg-primary`, `text-muted-foreground`, `var(--destructive)`).",
    "3. **No inline `style`.** Pages ship a nonce-only CSP that blocks style attributes. Express variation with classes and data attributes; set a meter by its `value` attribute.",
    "4. **Worker pages use the recipes, not React.** Copy the recipe markup and keep its classes and `data-slot` attributes; change only the text and attributes.",
    "5. **Every page declares private or public for search.** Paste `head-private.html` (noindex, nofollow, no structured data, and send `X-Robots-Tag: noindex, nofollow`) or `head-public.html` (title, description, canonical, Open Graph, JSON-LD). Private is the default. Both link the favicon at `{{assets}}/favicon.svg`: serve the package's `dist/favicon.svg` there (`@tanksterai/css/favicon.svg`), and under a nonce-only CSP allow it with `img-src 'self'` (or the origin `{{assets}}` is on).",
    '6. **`lang="en-GB"`** on every `<html>`, and UK English in the copy.',
    "7. **Text sits on a surface:** the background, glass, glass-inset, popover or the raised surface (`surface-raised`). Never on the ambient glow.",
    "8. **Motion stops under `prefers-reduced-motion`** (the stylesheet does it for CSS animations; JavaScript animation must check the media query).",
    "9. **Fonts are self-hosted.** Load `fonts.css` from the package; never Google Fonts or another CDN.",
    "10. **Every page shows its UI version:** the head recipes carry `<meta name=\"tankster-ui\" content=\"css@<version>\">`, and the stylesheet sets `--tankster-ui-version`.",
    "11. **Set type on a wrapper inside `<body>`, never on `<body>`.** `tankster.css` sets the body's font family and size outside its layers (so Chrome's own extension-page sheet cannot override them), which also beats a utility or a product's own rule on `<body>`. Import it unlayered.",
    "12. **Clickable means the pointer.** The stylesheet gives every enabled `<button>`, `role=\"button\"`, switch, tab, menu item and option, `<summary>`, `<select>`, checkbox, radio, file and colour input (and a `<label>` wrapping a checkbox or radio) `cursor: pointer` and no double-tap zoom, and the same controls `cursor: not-allowed` when they are `disabled` or `aria-disabled=\"true\"` (inside a busy form, the progress cursor instead: see below). A disabled `Button` from `@tanksterai/react` is `pointer-events: none`, as shadcn/ui's is, so the pointer passes through it and shows whatever is underneath, never `not-allowed`. Make anything clickable a real `<button>` or `<a href>` (or give it the right `role`) so it gets the same, and never put `cursor-default` on it.",
    "13. **Looks belong to the design system, behaviour to the product.** A product never writes CSS of its own and never invents a class: if a page needs a look the system does not have (a new tone, state, component or screen layout), add it to TanksterAI/design-system first, with its story, contrast pairings and changeset, release it, then use it. The product owns its words, its data, its state machine, its scripts and its security (CSP, nonces, cookies, escaping). Whole screens more than one product will show (a consent page, an approval) are patterns here (`Patterns/…` recipes); a product fills in their text.",
    "14. **Every flow ends on an outcome.** After a press that changes something, replace the controls with an `Outcome` (success, danger, warning or neutral) in a `role=\"status\"` region and move focus to its heading (it has `tabindex=\"-1\"`: a live region that arrives already filled is often not read), never a greyed-out button with a line of small print. Keep that region in place while the flow goes on and update the outcome in place (replacing it would drop the focus), so later changes are announced. Approved is not done: show the steps still to come with `Steps` until the flow really finishes. Follow `Patterns/Approval` for anything a person approves.",
    "15. **An approval leads with what will happen, in words.** The `ActionCard` comes first: the server, a `RiskChip` and the time left, then the title (verb first, the page's heading) and the facts (Effect, Undo, Cost, Asked by), built by the product from the request itself, so it is the authority. An action the product cannot describe gets a generic card, `high` risk, and says \"not known\" for what it cannot know: an unknown is never shown as safe. Anything that costs money says so, in the danger tone. Raw requests, JSON and IDs only ever appear inside the collapsed request details (`Collapsible` with `CodeBlock`, `KeyValueTable` and `ShortId`), never on the screen itself. Claims are always labelled as claims: the agent's reason in a `ClaimQuote` (\"Claude says why\", or that it gave none), an AI's words in an `AiCheck`, whose label always reads \"AI check: verify against the facts above\". An AI can only add warnings: on a mismatch the page also shows a destructive `Alert` above the actions. Approve stays the only primary button; Ask is a third, quieter action. Where the owner may question the agent before deciding, `AskPanel` goes under the card: each answer is quoted as the agent's claim. A fact whose words have structure (the statements a policy would grant) goes in a `RichText` inside its `ActionFact`, as plain `p`, `ol`, `ul`, `li`, `strong` and `code` elements built from text by the product, never from HTML: one list item per statement, never one run-on line. A `ClaimQuote` holds plain text only, between its quotation marks, so no `RichText` there. What the page knows about a request is an `UncertaintyMeter` (known, partly known, not known) that always says its level in words and lists what the request does not tell, never a colour alone; each claim of an AI check is an `Evidence`, with the request field it cites and the value the product read there; a claim that cites nothing real is not shown.",
    "16. **A public website's frame is `SiteHeader`, `SiteFooter` and `PageHeader`.** The `SiteHeader` holds a `SiteBrand` and one `SiteNav` of `SiteNavLink`s: on a phone the links fold into a Menu button that opens a native popover (no script, fixed id `site-menu`, so one `SiteNav` per page); from `md` up they sit in a row. A marketing site uses `SiteHeader floating` with `SiteNav menu=\"sheet\"`: a full-screen modal sheet that keeps focus inside it, filled from `SiteMenuGroup`s of `SiteMenuLink`s, with `SiteNavLink look=\"pill\"` in the row. The sheet opens by invoker commands (Chrome 135, Firefox 144, Safari 26.2): a site that uses it ships the invokers polyfill under its CSP nonce, or keeps the default panel, because without them Menu does nothing on a phone. It closes the sheet when the window widens past md, so focus returns to a visible control. One link per page is `current`. For page-to-page motion it imports `@tanksterai/css/transitions.css` and names its main region `view-transition-name: page`; an app never imports it. Mark the current page with `current`, never by colour alone. The `SiteFooter` carries the legal words once (`SiteFooterText`) and the policy links (`SiteFooterLinks`). Each page opens with one `PageHeader`: an optional `PageEyebrow`, the `PageTitle` (the page's only `h1`) and a `PageLede`. Show a fact such as a registered number once, in the footer, not again in every section.",
    "17. **The lightning is `@tanksterai/css/spark`.** A public website makes one player with the approved strikes (`createSpark({ bolts })` with `@tanksterai/css/spark/bolts.json`) and calls `watch()` (Segmented and Tabs), `listen()` (buttons, header and menu links, the menu and disclosures opening, cells, linked cards and other radio groups, by touch, mouse or keyboard; scrolling draws nothing) and `arrive()` (the page a link opened). It draws nothing under reduced motion or forced colours and keeps strikes 1.2 s apart; `data-spark=\"off\"` keeps one control or region quiet. Approval and consent screens do not call `listen()`: nothing should flash where a person is deciding.",
    "",
    "## Using the components and recipes",
    "",
    "Each of these is a requirement, and the recipe gate in TanksterAI/design-system fails the recipes that break the first four.",
    "",
    "- **Name every meter.** `<Meter aria-label=\"Time left on the code\">`, or a `<label for>` pointing at it. A meter with no name is announced as a bare number.",
    "- **Wire every field error.** Give the control `aria-invalid=\"true\"` and `aria-describedby` with the `FieldError`'s `id` (and the `FieldDescription`'s, when there is one), and mark the `Field` `invalid`. The error says what went wrong in words.",
    "- **A confirm dialog starts on the safe choice and keeps the outcomes apart without JavaScript.** The safe choice is a `DialogClose` with `autoFocus` (it only closes). The action is a real submit, `<Button type=\"submit\" name=\"intent\" value=\"…\">`, in a `<form method=\"post\" action=\"…\">` inside `DialogContent`, so a page that never hydrates still does the right thing. Never make the destructive button a `DialogClose`.",
    "- **Every dialog id is unique on the page.** `<Dialog id=\"unpair-relay\">` is required: triggers open their dialog by id (`commandfor`), and a generated id would repeat across React roots and copied recipes. The dialog recipes say `{{dialog-id}}` (`{{dialog-id-2}}` for a second dialog) wherever the id goes: replace every occurrence with one id of your own. `recipes.json` lists each recipe's `placeholders`.",
    "- **Every chart id is unique on the page.** A chart's `<svg>` is named by its title and described by its description, by id. The chart recipes say `{{chart-id}}` (`{{chart-id-2}}` for a second chart) wherever the id goes: replace every occurrence with one id of your own for each copy.",
    "- **A submitting form says so, and cannot be sent twice.** On `submit`, the page's script sets `aria-busy=\"true\"` on the form and `aria-disabled=\"true\"` on its submit buttons (not `disabled`: a disabled button's `name` and `value` would drop out of the request), and ignores any further submit while the form is busy. It clears both on `pageshow` when `event.persisted` (the page came back from the back-forward cache) and when the request fails. The stylesheet then shows those buttons with the progress cursor and fades the inactive ones (an inactive control is exempt from the contrast minimum, and assistive technology is told it is unavailable). Announce the wait in a `role=\"status\"` region where the page has one. Without JavaScript a press still submits.",
    "- **Pick the head recipe:** `head-private.html` (the default: noindex, no structured data, plus the `X-Robots-Tag: noindex, nofollow` header) or `head-public.html`. Fill the public head's JSON-LD with `jsonLd()` or `jsonLdScript()` from `@tanksterai/css/jsonld`, never by pasting text: they escape `<`, `>` and `&`, so a `</script>` in a description cannot end the script.",
    '- **`<html lang=\"en-GB\">`**, and UK English in every string.',
    "- **A toned timeline entry says its state in a word.** Give every `TimelineItem` with a `tone` a `status` in words (\"Refused\", \"Waiting for you\"; a bare number is no state word): it is shown and read, so the state never rests on the marker's colour. The types require it; with none, or one that is not words (blank, or only digits), the tone's word (`toneLabel`) is shown instead.",
    "- **Wire every copy button.** A `ShortId` shows a long ID shortened in the middle; its copy button is `type=\"button\"` with the whole ID in `data-copy`, named after the ID it copies. The page's script copies `data-copy` to the clipboard on press and says so in its `role=\"status\"` region (\"Copied.\"). Keep the whole ID in the markup (its `sr-only` copy is what is read out and what a selection copies) and never replace it with the shortened form.",
    "- **Two controls side by side go in an `Actions` row** (`<Actions>` from `@tanksterai/react`, or the `tankster-building-blocks--action-row` recipe's markup), primary first: spaced the same on a line and when it wraps. Never leave buttons loose in text or in a row with no gap: a wrapped second button lands touching the first. Every control is a target of at least 24 by 24 px (WCAG 2.5.8) and, as this system's own rule, at least 8 px (`--space-2`) from the next; whole pages reflow to 320 px (WCAG 1.4.10). The layout gate in TanksterAI/design-system fails any recipe that breaks these, and every product runs the same checks on its own pages: in a Playwright spec, `defineUiChecks(test, expect, { routes: [...] })` from `@tanksterai/css/ui-checks` checks each route at 320, 412 and 1280 px for these rules, sideways spill and axe's WCAG 2.2 AA rules (add `@axe-core/playwright` as a dev dependency, pinned exactly). List every page and every state of one (an error, a result, the widest table, the 404), and never loosen a check to pass: change the page.",
    "- **No `style` prop.** The components leave it out of their props on purpose (rule 3); use `className` and data attributes.",
    "- **An outcome is a heading.** `Outcome`'s title is the page's main heading when it is the whole screen (`level={1}`); its icon is decoration and hidden from assistive technology, so the title says the outcome in words. A page that closes itself after an outcome waits at least 20 seconds (WCAG 2.2.1): it says so once in a fixed sentence inside the status region, counts down visibly outside it (not read out every second), offers a way to stay (\"Keep open\"), and says the tab can be closed when the browser refuses to close it.",
    "",
    "## Colour roles",
    "",
    "Dark is the default; light follows the system. Force a theme on any element with the `dark` / `light` class or `data-theme=\"dark\" | \"light\"`.",
    "",
    "| Token | Dark | Light | Use |",
    "| --- | --- | --- | --- |",
  )
  for (const [name, dark] of Object.entries(tokens.themes.dark)) {
    push(`| \`${name}\` | \`${dark}\` | \`${tokens.themes.light[name]}\` | ${cell(tokens.descriptions[name] ?? "")} |`)
  }
  push("", "## Shared tokens", "", "| Token | Value |", "| --- | --- |")
  for (const [name, value] of Object.entries(tokens.shared)) push(`| \`${name}\` | \`${cell(String(value))}\` |`)
  push(
    "",
    "## Migration aliases (`--tk-*`)",
    "",
    "The names design-tokens used, written as literal values in every theme. For moving existing CSS only: new code uses the roles above. They are removed in 2.0.0. `--tk-accent` is `primary` (the ember), not the neutral `accent`.",
    "",
    api.tokens["@tanksterai/tokens/tankster.css"].map((/** @type {string} */ n) => `\`${n}\``).join(", "),
    "",
    "## Components (`@tanksterai/react`)",
    "",
    "React 19, server-rendered with no `style` attribute. Props listed are the package's own; every component also takes its element's normal attributes.",
    "",
  )
  for (const [name, info] of Object.entries(api.components)) {
    const c = /** @type {any} */ (info)
    if (c.kind !== "component") {
      push(`- \`${name}\` (${c.kind})`)
      continue
    }
    const props = Object.entries(c.props)
      .map(([p, d]) => {
        const v = /** @type {any} */ (d)
        return `\`${p}${v.optional ? "?" : ""}\`${v.values ? `: ${v.values.map((/** @type {string} */ x) => `"${x}"`).join(" \\| ")}` : ""}`
      })
      .join("; ")
    push(`- **${name}**${props ? `: ${props}` : ""}`)
  }
  push(
    "",
    "## Recipes (`@tanksterai/css/recipes/`)",
    "",
    "Static markup, rendered from the same components. `surface: glass` means place it on a `glass` panel; `own` means it brings its own surface. Replace every placeholder listed (see the dialog and chart rules above).",
    "",
    "| Recipe | Kind | File | Surface | Placeholders |",
    "| --- | --- | --- | --- | --- |",
  )
  for (const r of recipes.recipes) {
    const fill = (r.placeholders ?? []).map((/** @type {string} */ x) => `\`${x}\``).join(", ")
    push(`| ${cell(r.name)} (\`${r.id}\`) | ${r.kind} | \`${r.file}\` | ${r.surface ?? ""} | ${fill} |`)
  }
  push(
    "",
    "## Data slots",
    "",
    "Every component marks its parts with `data-slot`; the stylesheet's forced-colours rules select them. Keep them when copying markup.",
    "",
    api.slots.map((/** @type {string} */ s) => `\`${s}\``).join(", "),
    "",
    "## Classes in the compiled stylesheet",
    "",
    "`@tanksterai/css/tankster.css` contains exactly these classes. Without Tailwind, a class not in this list does nothing.",
    "",
    api.classes.map((/** @type {string} */ c) => `\`${c}\``).join(" "),
    "",
  )
  return lines.join("\n")
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const fresh = generate()
  if (process.argv.includes("--check")) {
    for (const target of TARGETS) {
      const file = path.join(ROOT, target)
      if (!existsSync(file) || readFileSync(file, "utf8") !== fresh) {
        console.error(`::error file=${target}::${target} is stale: run npm run build.`)
        process.exit(1)
      }
    }
    console.log("AGENTS.md is current in both packages")
  } else {
    for (const target of TARGETS) writeFileSync(path.join(ROOT, target), fresh)
    console.log(`wrote AGENTS.md (${fresh.split("\n").length} lines) into @tanksterai/css and @tanksterai/react`)
  }
}
