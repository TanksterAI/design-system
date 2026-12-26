# @tanksterai/css

## 1.16.0

### Minor Changes

- 2ea1a56: The lightning answers touch as well as the mouse. `@tanksterai/css/spark` gains `listen()` (buttons, header and menu links, the menu and disclosures opening, cells, linked cards and radio groups outside a Segmented; a scrolling finger draws nothing), `press()` and `arrive()` (the strike along the header on the page a link opened). A strike over an open sheet or dialog is drawn inside it. On the light theme the lightning reads as ember, not brown.
- afa2e6e: The products' lockups moving once now ship, for dark and light pages: `brand/once/products/<product>/lockup.svg` and
  `light/lockup.svg` for all eighteen public products, listed in `brand/index.json`. The files are the kit's own, unchanged.
  This adds about 19 MB unpacked (about 1.8 MB compressed) to the package; no size limit changes.

## 1.15.0

### Minor Changes

- 396f07d: The logo kit adds four product logos, still and moving: Cerberus Review, Keymaster, Night Ledger and QuarterDeck.
- 425b9fa: `Segmented` takes a `level`: `surface` gives a filter that is part of the page the glass scale's surface level (`glass-surface`: the same fill and edge, no backdrop blur), in React and as the `components-segmented--surface` recipe. The default, `popover`, is unchanged.

## 1.14.0

### Minor Changes

- 45e6b3c: Add the Tankster AI logo kit at `@tanksterai/css/brand/*`: the lightning T (bare, one-colour), the lockup and stacked logo, the dark glass tile and the avatars, and the symbol and lockup of each of fourteen products. Every logo comes as a still (SVG). The company mark, lockup and stacked logo and the product lockups also have a light version for white pages, and the marks and symbols come at 16, 24 and 32 px; the company logo also comes as moving files that play their lightning once and then rest. With them come PNG favicons, a `favicon.ico`, app icons, avatars and a link preview. `brand/index.json` lists each file's use.
  
  `@tanksterai/css/favicon.svg` is now the lightning T from the kit, in place of the provisional mark, at the same path, so the head recipes need no change. The `Mark` component stays as it is.
  
  Moving SVGs show their still under reduced motion; none runs script. The MP4 and GIF files cannot do that, so a page that uses one must offer the still itself. The products' moving logos, the repeating versions, the videos, and the platform avatars and covers are in the repository (`packages/css/src/brand/once`, `loop`, `motion` and `platforms`) and not in the package.

### Patch Changes

- f09f9b6: Build the stylesheet with Tailwind CSS 4.3.5.

## 1.13.2

### Patch Changes

- 8d0299b: Comments and older changelog entries no longer carry names that belong to other work, and the names test now reads spaced, three-word and in-hyphen forms.

## 1.13.1

### Patch Changes

- 4e3ad6a: The agent guide, sample content, generated recipes, comments and changelogs now use generic names in their examples.
- c445ee6: Update lucide-react to 1.84.0 and tailwind-merge to 3.7.1.

## 1.13.0

### Minor Changes

- 63c0a21: Document and test a three-level glass scale: surface, popover and modal. `glass` is the popover level and is unchanged. New `glass-surface` (the glass fill and edge with no blur, for panels that are part of the page) and `glass-modal` (the popover at 92% with a 24 px blur, for dialogs and sheets over a scrim) join it, with two new tokens, `--glass-modal` and `--glass-blur-modal`. Blur is reserved for the two overlay levels, a test holds every backdrop blur to 24 px and saturation to 160%, and every level keeps the same four fallbacks (no backdrop-filter, reduced transparency, more contrast, forced colours). Text on each level is held to 4.5:1 over the brightest glow and over a dialog's scrim.
  
  `tankster.css` no longer carries the spaces Tailwind's minifier leaves after commas and around `*` and `/` inside `var()` values, so the new levels fit the existing size budget. No declaration changed.

### Patch Changes

- c4b5ae4: `checkFocusIndicators` no longer reports, now and then, that focus leaves an `autofocus` control "as soon as it arrives" (WCAG failure F55) on a page that has only just loaded. The browser applies `autofocus` in its next rendering update, which could come after the check had cleared focus; the check now waits for that update first. Nothing it measures has changed.
- 994efad: `checkFocusIndicators` and `checkInteractionStates` no longer wait for ever on a page whose clock is stopped (Playwright's `page.clock.pauseAt()`, or virtual time paused over CDP). A step that gets no answer for 10 seconds, measured outside the page, now ends the check with an error that names the cause and the way out (`page.clock.resume()`), and the page is put back as it was. If putting it back fails too, or gets no answer within a further second, you still get the first error; its message then says the page may not be put back yet (a step already sent runs if the page answers). Focus is taken off what a failed focus walk left it on, and again after a key press that lands once the check has given up; that happens when the page answers, which can be just after the error. That later blur takes focus off whatever has it then, focus you set after the error included, and the press's remaining keys can still move focus. The next check on the same page object waits for both; before using the page yourself, take a fresh one. What the checks measure has not changed.

## 1.12.1

### Patch Changes

- 9f1585e: Stop `AmbientBackdrop` stretching into tall bands on long pages. Its glows are now sized by the screen instead of the page, and sit in the first and last screen. A page one screen tall looks the same, except while a phone's address bar is showing: the glows are then sized by the taller screen (`lvh`), so they are a little larger, and clipped by the backdrop. An area shorter than one screen does change: its glows now fill the box, as a stronger wash. A product that carries a copy of this markup, or of the `document.html` recipe, needs the new copy.

## 1.12.0

### Minor Changes

- be17886: Add the data-visualisation palette to Ember Glass, in both themes. Six ordered categorical roles (`series-1` … `series-6`: equal lightness band, spaced hue, ordered so neighbours stay apart under colour-vision deficiency), a five-step sequential ramp (`ramp-1` … `ramp-5`, weakest to strongest against the surface), a diverging pair (`diverge-low`, `diverge-high`) and a `gridline` role, each with Tailwind utilities (`fill-series-1`, `stroke-gridline`, `bg-ramp-3`). `Patterns/Chart` shows a line chart and a bar chart in plain SVG with direct labels, a line style and marker per series, a one-sentence summary and a table alternative. Each series, ramp step and diverging end reaches 3:1 as a graphic on glass, glass-inset, popover and the background; each series reaches 4.5:1 as label text; the gridline has its own 1.5:1 floor and is quieter than every series, so it is not held to 3:1; neighbouring series are at least 0.06 apart in OKLab for normal vision and for simulated protanopia, deuteranopia and tritanopia. Additive: `chart-1` … `chart-5` are unchanged. The chart recipes carry `{{chart-id}}` where a chart's id goes; give each copy its own.
- fe2dca0: Add density modes. `data-density="compact"` or `"comfortable"` on a container remaps the control heights and spacing of the Button (default and icon sizes), Input, Table, Field and list rows (SettingRow) inside it, not of the element that carries it. The nearest region decides; `"default"` ends one, and what it holds keeps its own sizes. An unknown value is ignored: the region around it, if any, carries on. Pages without the attribute are unchanged. Compact controls are 2rem (32 px at the browser's default 16 px root size, where they clear the 24 px target floor). The primary pointer decides: where it is coarse (a phone or a tablet) compact's sizes are off, so no control goes under its own default size there, but a compact region inside a comfortable one still ends it and returns its controls to their default sizes (44 px to 40 px for a default button); a laptop with a trackpad and a touch screen still gets compact. Comfortable controls are 2.75rem (44 px). In a region the density wins over size classes; a product's own unlayered rule competes with it as usual. It uses `@scope` (Chrome 118, Safari 17.4, Firefox 146); an older browser shows the default sizes. The attribute and classes only: no inline styles.
- 42a1a78: Add `checkFocusIndicators` to `@tanksterai/css/ui-checks`, and an opt-in `focus` option to `defineUiChecks` (off by default; pass `true` or `{ maxStops }`). It presses Tab through each route and compares every stop before and after focus: it fails a stop whose focus adds no outline, ring or opaque border change, one painted below 85% opacity (this check's threshold), one under 3:1 against the surface beside it, or one whose colour it cannot parse. The walk follows open shadow roots and same-origin frames, counts a date or time input as one stop, and reports a cross-origin frame as not checked. It reports when `maxStops` ends the walk early; `maxStops` must be a positive integer. Products that want the check add `focus: true` after they move to this release.
- f5b3548: Controls that did not answer the mouse now do. On hover: `Switch` (its edge), `CollapsibleTrigger` (an underline), `SiteBrand` and `WorkToken` (the accent fill), and the `secondary` `Button` (its edge: the fill alone did not show in the light theme). On press, the same slight shrink as `Button`: `TabsTrigger`, `CollapsibleTrigger`, `NavLink`, `WorkToken`, the link in a table heading and the site frame's links and buttons. Nothing looks different at rest.
- abd1104: Add `checkInteractionStates` to `@tanksterai/css/ui-checks`, and an opt-in `states` option to `defineUiChecks` (off by default; pass `true` or `{ hoverExempt, maxControls }`). It hovers and presses every interactive control with a real mouse and fails one whose colour, background, border, shadow, outline, text decoration, opacity or transform (`scale`, `translate` and `rotate` too) does not change (on hover, and again on press); text fields, range, colour and hidden inputs, what is already chosen (a checked radio, the selected tab, the current page's link) and `data-hover-exempt` controls are exempt (`HOVER_EXEMPT`, which a product can extend); a native `select` is not. Only what is painted counts. It opens each `<details>` and closed dialog, and reports a page with no control to check and controls in a shadow root or a frame. Disabled controls (`disabled` or `aria-disabled`) must be marked inactive, must not show the pointer cursor and must not trap focus. Clicks, submits and mouse and pointer presses are cancelled while it runs: ahead of every handler of the page's own under `defineUiChecks`, or when `guardInteractions(page)` runs before `page.goto`; on a page that was already open, a capture listener on `window` still runs. Hover, focus and key handlers always run, so point it at test data, never a live account. Run one check per page at a time: a second one started meanwhile, `checkFocusIndicators` included, throws. Stacked on the focus-indicator check; products that want it add `states: true` after they move to this release. The library's own recipes pass it in both themes, except for the gaps named in `test/ui-checks-recipes.test.ts`: links in `SiteFooterText` and inside sentences, and the press on a `Switch`, a `SegmentedOption` and a button that opens a dialog. Exempt those with `hoverExempt` or `data-hover-exempt` for now.

### Patch Changes

- 1fe65d9: Draw the site frame's links and buttons, the navigation and the scrollable table's focus ring in the full `ring` role. They used it at 40% opacity, which measured 1.9:1 on the light theme and 2.9:1 on dark, below the 3:1 the contrast contract proves for the role. Text fields now draw the same full ring on focus, an invalid field shows that ring when focused (it showed no focus indicator), and links and every other default outline use the full role (they were at 50%). A source test now fails a faded focus ring or outline, with no exemption.
- f5b3548: Show the chosen segment's and tab's words in forced colours (Windows High Contrast). The browser painted a plate of the fill's own colour behind them, so they were invisible (1:1). The chosen item, and what is inside it, now sets its own system colours.

## 1.11.0

### Minor Changes

- f273100: Visual change: `AskPanel`'s hint now says "Asking does not approve or refuse this request." in place of "Asking changes nothing about this request."; pass `askingNote` to say it your own way. `AskPanel` also takes `waitingLabel`, `limitLabel` and `remainingLabel` for its other fixed sentences, `level` (2 or 3) for its heading and `id` to keep separately rendered panels apart, and its section is now a region named by the heading. `method="get"` still works but is discouraged.

## 1.10.1

### Patch Changes

- 6e1ff00: The checked sheet module (`tankster.css.ts`) now starts with a generated-file header naming the sha256 of every byte after it, and the repository commits the same hash as the release anchor in `dist/SHA256SUMS`, so a reviewer can verify a vendored copy. The embedded sheet no longer rewrites an apostrophe inside a font name, and no longer reads a `/*` inside an unquoted `url()` as a comment. The built stylesheets are unchanged by this.

## 1.10.0

### Minor Changes

- 4c5c4b6: Add `AskPanel`: the owner's questions to an agent under an approval, with the answers quoted as the agent's claims. It posts a native form (no script), says how many questions are left, and wires its error to the field.
- 1faa318: Publish a checked copy of the embedded stylesheet. `dist/tankster.embedded.css` is `tankster.css` with the Geist and Geist Mono faces embedded as woff2 data URLs (the sheet the consumers vendor: one file, no network for the typeface). `dist/tankster.css.ts` is that sheet as a TypeScript module whose header names its generator, its source and version, and the sha256 of its body, and `dist/tankster.css.sha256` holds that hash in sha256sum format. The body hash is the release checksum of `tankster.embedded.css`, so a consumer can vendor the same bytes and a reviewer can verify them. No existing file or export changes: `tankster.css` and `fonts.css` are unchanged.
- 934a407: Add motion tokens by role. Durations `--duration-feedback` (150 ms), `--duration-state` (250 ms), `--duration-overlay` (450 ms) and `--duration-hero` (700 ms, once per screen); matching easings `--easing-feedback`, `-state`, `-overlay`, `-hero` and a new `--easing-exit`; an exit factor `--motion-exit-factor` (0.6) and a stagger ceiling `--motion-stagger-step` / `--motion-stagger-ceiling`. Tailwind gets `duration-feedback|state|overlay|hero` (and `-exit` variants) and `ease-feedback|state|overlay|hero|exit`. Components adopt them only where the value was already the same, so nothing looks different. The 1.9.0 utilities `duration-150` and `duration-(--duration-base)` stay as deprecated aliases with the same values, so nothing that uses them breaks; they are removed in a future major. `test/budgets.test.ts` now checks the tokens, bans `transition: all` and keeps the infinite-animation cap.

### Patch Changes

- 84c5682: Darken the light theme's `--destructive` from `oklch(0.48 0.18 25)` to `oklch(0.47 0.18 25)`, so destructive text on the 20% destructive tint over the raised surface (the destructive button's hover tint) reaches 4.5:1 (it measured 4.41:1). This is a value correction to meet the existing contrast contract, not a new or renamed token, so it is a patch. The dark theme is unchanged.
- b725df9: Stop the Meter's fill transition under `prefers-reduced-motion`. The global rule's `*` does not reach `::-webkit-meter-optimum-value`, so the fill still animated for 1000ms; the meter's pseudo-elements are now in the rule.
- b725df9: The relay popup recipe's status region is `aria-atomic="false"`, so a change to the wake line is read alone instead of the whole card, and `StatusIndicator`'s docs say to keep buttons outside a live region. The recipe gate now fails any live region that contains a button.
- 730463b: Fix the primary button and the default badge in forced colours (Windows High Contrast) on the light theme. Their text stayed the theme's near-white on the system's white (about 1.02:1), so axe's colour-contrast rule failed. They now take the system's button colours (ButtonFace and ButtonText) inside the existing forced-colours block. Nothing outside forced colours changes, and no class, token, recipe or prop is removed or renamed.
- 15dba97: Fix the Ember spark player (`createSpark`) so it does nothing in forced colours, as its header says: it now checks `(forced-colors: active)` next to `prefers-reduced-motion` and creates no overlay. A missing `matchMedia` no longer throws.

## 1.9.0

### Minor Changes

- 7cb7e42: Add the Ember spark as a package: `@tanksterai/css/spark` (a small player, `createSpark`) and `@tanksterai/css/spark/bolts.json` (twelve strikes of the approved lightning, written once as data). The drawing's CSS (`spark-glow`, `spark-core`, streak, after-images, flare, sparks and the overlay) now lives in the theme, and the page-transition pill stretches and flares on its way. Nothing is drawn under reduced motion or in forced colours, and the player writes no style attribute.

## 1.8.0

### Minor Changes

- 781029e: `Segmented` and `Tabs`, with an indicator that slides to the chosen option.
  
  - `Segmented` and `SegmentedOption`: a choice between a few options on native radio buttons, so it renders the same on the server, works without JavaScript, submits with its form and is read as a radio group. `legend` names the group.
  - `Tabs`, `TabsList`, `TabsTrigger` and `TabsContent`: one panel of several. The first tab (or `defaultValue`) is chosen when the page is rendered, so its panel is there before any script runs. Arrow keys, Home and End move between tabs.
  - The indicator is one element that CSS anchors to the chosen option (`data-spark-scope`, `data-slot="spark"`), so there is no inline style. Browsers without anchor positioning fill the chosen option itself; nothing moves under reduced motion; forced colours use Highlight.

## 1.7.0

### Minor Changes

- 55e901d: The site frame for a marketing site, and motion for pages and disclosures:
  
  - `SiteHeader floating`: a glass pill that stays at the top as the page scrolls, carried unchanged across page transitions.
  - `SiteNav menu="sheet"`: on a phone, a full-screen sheet on the native modal `<dialog>`, opened and closed by invoker commands with no script. It keeps keyboard focus inside it, makes the page behind it inert, closes on Escape and returns focus to Menu. Menu and Close sit in the same place. It is named by a hidden `site-menu-title` heading. `sheet` and `sheetBrand` set what it shows; the default `menu="panel"` is unchanged. Its bar and links sit on glass over the page's glow. Invoker commands need Chrome 135, Firefox 144 or Safari 26.2: a product that uses the sheet ships the invokers polyfill under its own CSP nonce, or keeps the panel. Mark one link per page `current`: two pills cancel a page transition.
  - `SiteMenuGroup` (a labelled list) and `SiteMenuLink` (a large link with a line on what it holds) fill the sheet.
  - `SiteNavLink look="pill"`: the current page as a filled pill, with `view-transition-name: nav-pill`.
  - `@tanksterai/css/transitions.css`, opt in: cross-document page transitions (the page cross-fades and settles; the header stays; the pill runs to the new page). A file of its own, so an app's screens never animate between pages unless it asks.
  - `Collapsible` opens and closes by growing to its content's height where the browser supports `::details-content` and `interpolate-size`, and at once under reduced motion.
  - `@tanksterai/css/ui-checks`: `layoutProblems`, `checkLayout` and `checkAccessibility` switch that opening off while they measure (through CSSOM, so it holds under a nonce-only CSP, and they report it if it does not take), so a disclosure just opened on a rendered page is measured, and checked by axe, at its full height rather than as still closed.
  - Forced colours: the sheet's Close button and links get the system focus outline; the current sheet link keeps an outline.

## 1.6.0

### Minor Changes

- e9232ce: Add the floor parts: `FloorGrid`, `FloorCorner`, `FloorStation`, `FloorLine`, `FloorCell` and `WorkToken` (work moving through stations, each state said in words first), `LineStrip` (a line at a glance for a phone), `BudgetRibbon` and `BudgetItem` (allowances led by the next wall), `Scrubber` (a replay control on a native range input), and `CommandBar`, `Plan`, `PlanStep` and `ContextPane` (asking an agent and the numbered plan it returns). The forced-colours focus rule covers the new focusable parts.
- 467877e: Add the frame of a public website: `SiteHeader`, `SiteBrand`, `SiteNav` and `SiteNavLink`, `SiteFooter` (`SiteFooterText`, `SiteFooterLinks`, `SiteFooterLink`) and `PageHeader` (`PageEyebrow`, `PageTitle`, `PageLede`).
  
  - On a phone the header's links fold into a Menu button that opens a native popover (no script; it closes on Escape or a click outside and returns focus to the button). From `md` up they sit in a row. Every link is a 44 px target on a phone. The current page is `aria-current="page"` and is heavier and underlined, never colour alone. A page has one `SiteNav`: its menu has the fixed id `site-menu`.
  - The footer carries the legal words once and the policy links; the page header is an optional eyebrow, the page's one `h1` and a lede.
  - None takes a `style` prop. The forced-colours focus rule covers the new focusable parts, and the menu panel and current link keep an edge and an outline there.
  - Agent guide rule 16 says how to compose them. The stylesheet budget is raised from 14,600 to 16,159 bytes gzipped (this build is 14,690).

## 1.5.0

### Minor Changes

- 1241b40: Add `UncertaintyMeter` (how much of a request is understood, in words: Known, Partly known, Not known, with what is not known listed under it; an unknown is hollow and dashed, never green or red) and `Evidence` (a claim that opens, on the native `<details>`, to the request field and value it came from).

## 1.4.0

### Minor Changes

- e90a79d: Add `RichText`: free-flowing words with structure (paragraphs, numbered and bulleted lists, bold, inline code) for a fact whose value is more than one line, such as the statements an approval would grant. The product builds plain elements from text; the component styles them by element.

## 1.3.0

### Minor Changes

- 014dd77: Console building blocks, for operator consoles (an operator console first):
  - `StatGroup` and `Stat`: headline numbers as a description list; a change says its direction in words ("Up:", "Down:", "No change:") and its tone says whether that is good. The value rises in once.
  - `Table` (with `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`, `TableCell`, `TableCaption`), after shadcn/ui's: the container is a named region that takes focus, so a wide table scrolls sideways from the keyboard. A sortable `TableHead` takes `sortHref` and `sort`: a link with a direction glyph, and `aria-sort`. A selected row is `data-state="selected"`.
  - `Empty` (with `EmptyHeader`, `EmptyMedia`, `EmptyTitle`, `EmptyDescription`, `EmptyContent`), after shadcn/ui's.
  - `Timeline` and `TimelineItem`: what happened, newest first, each with a `<time>` and a tone. A toned entry must have a `status` in words (shown and read; a bare number is no state word), so its state never rests on colour; without one at run time, its tone's word (`toneLabel`) is shown instead. A neutral entry's status may be a number.
  - `Sparkline` and `sparklinePoints`: a trend line drawn on the server from SVG attributes, named in words; it draws in once (`animate-draw`, a new keyframe).
  - `Nav`, `NavList`, `NavItem`, `NavLink`: bottom tabs on a phone and a rail from `md` up (`placement="app"` fixes it clear of the home indicator and sticks it; `NavInset` keeps the page's last content clear of the bar); the current page is `aria-current="page"` with an indicator, and a badge is read with what it counts.
  None of these takes a `style` prop (products render under a nonce-only CSP).
  In forced colours, the focus rule covers `table-container`, `table-sort` and `nav-link`, the current nav link keeps a Highlight indicator and an outline, and the sparkline is drawn in CanvasText.

### Patch Changes

- 778a154: The licence is now the Tankster AI Source-Available Licence, replacing MIT, ahead of the repository going public. The code may be read, and used only to build, test or operate Tankster AI Ltd's own products. The names "Tankster" and "Tankster AI", the mark and logos, "Ember Glass" and the product names are never licensed. The licence is revocable, ends on breach, and is governed by the law of England and Wales.
  
  Each package now ships a NOTICE for the third-party material it carries:
  - shadcn/ui's MIT notice;
  - Tailwind CSS's MIT notice, for the compiled stylesheet;
  - Lucide's ISC notice, and Feather's MIT notice, for the icons inlined in the recipes;
  - the SIL Open Font License for Geist and Geist Mono.
  
  `tankster.css` now keeps Tailwind's own licence banner, under the package's banner, which no longer says MIT. The package READMEs no longer say MIT either.

## 1.2.0

### Minor Changes

- c5a1d77: `Actions`, a row of buttons that keeps them apart on one line and when it wraps (`justify`: start, end, between; the primary action first), with its recipe `tankster-building-blocks--action-row`. Two buttons loose in a paragraph touched on a phone in one product; every product now uses this instead.
  
  A layout gate on every recipe: controls at least `--space-2` apart and never overlapping, every target at least 24 by 24 px (WCAG 2.5.8), and whole screens reflowing to 320 px (WCAG 1.4.10; the 360 px extension popups keep their own popup gate). Open dialogs and open `<details>` are measured too. It found and fixed:
  - `CollapsibleTrigger` was 20 px tall. It is now at least 24 px.
  - The consent page was a fixed 420 px wide. It is now `w-full max-w-[420px]`.
  
  The agent guide says the rule. The design-system page has cards for every export again: the Approval v2 components (ActionCard, RiskChip, ClaimQuote, AiCheck, request details, Collapsible) were missing, which failed `test/design-artifact.test.ts` on main.
- bcc9c84: Patterns/Approval v2: an approval page explains itself (TanksterAI/design-system#27).
  
  - New components: `RiskChip` (low, medium, high, in words), `ActionCard` with `ActionCardHeader`, `ActionCardTitle`, `ActionFacts` and `ActionFact` (a `tone` for the cost and the undo), `ClaimQuote` (an agent's reason or answer, labelled as a claim), `AiCheck` (match, partial, mismatch, unavailable, always labelled "AI check: verify against the facts above"), `Collapsible` (the native `<details>`, closed by default), `CodeBlock` (pretty JSON that wraps), `ShortId` and `shortenId` (long IDs shortened in the middle, with copy) and `KeyValueTable` (headers).
  - New token: `font-family.voice` (`--font-voice`), the voice of a quoted claim.
  - Patterns/Approval: Waiting now leads with the action card, the claims and the collapsed request details, with Ask beside Approve and Decline; new stories Card, Card with mismatch, Ask thread, Unknown operation and History row.
  - Rule 15 in the agent guide: an approval leads with what will happen, in words.
- 358e369: `@tanksterai/css/ui-checks`: the layout gate's checks, for every product's own pages. `defineUiChecks(test, expect, { routes })` writes Playwright tests that check each route at 320, 412 and 1280 px for layout and for axe's WCAG 2.2 AA rules. The layout checks:
  - Every control is at least 24 by 24 px and 8 px (`--space-2`) from the next.
  - No control overlaps another or is off-screen, unless a focusable region that scrolls sideways holds it.
  - Nothing runs past the edge.
  - Every `<details>` and dialog is opened and measured, and axe runs inside each dialog too.
  - The page is measured as tall as it is, so a sticky action bar sits where it rests.
  
  `checkLayout`, `checkAccessibility` and `layoutProblems` check one page. `finishAnimations` jumps every animation that ends to its end (a dialog's fade-in) and leaves a spinner spinning. The recipe gate runs the same function, which now measures more:
  - A field inside a `<label>` is measured as the label line a press reaches, for its size and its gaps.
  - Links in a row (not in a sentence) are targets.
  - A dialog already open is measured as it is.
  - Decoration (`aria-hidden`, or clipped with no text), fixed elements and content in a focusable region that scrolls sideways are not counted as spill.

## 1.1.0

### Minor Changes

- b5a46b0: A favicon, the browser toolbar's colour and a pending state for forms.
  
  - **`dist/favicon.svg`** (exported as `@tanksterai/css/favicon.svg`): the Tankster mark exactly as the `Mark` component renders it, filled from the tokens as sRGB hex (so every browser draws it) and following the system theme. It is generated at build, so `mark.tsx` stays the mark's one source, and the build fails on any element or attribute in the mark it cannot copy. The mark is provisional until the Tankster AI logo is final; changing it in `mark.tsx` changes the favicon.
  - **Both head recipes** link `{{assets}}/favicon.svg` and set `<meta name="theme-color">` for the dark and light themes (the background role as sRGB hex). Serve `dist/favicon.svg` at `{{assets}}/favicon.svg`, and under a nonce-only CSP allow it with `img-src 'self'`.
  - **`form[aria-busy="true"]`**: its buttons show the progress cursor, and the inactive ones fade. The page's own script sets `aria-busy="true"` on the form and `aria-disabled="true"` on its submit buttons at submit (not `disabled`, so the submitter's name and value are still sent), ignores a second submit, and clears both on `pageshow` when `event.persisted` and when the request fails; only an inactive button fades, so a faded button is always one WCAG exempts from the contrast minimum. The agent guide says how.
- 48b5f05: Outcomes, and a pattern for approvals. A flow that changes something now ends on an unmistakable result instead of a greyed-out button: the new `Outcome` component (a large icon in a tinted ring, a heading and what happened, in `success`, `danger`, `warning` and `neutral` tones; `level` sets the heading level; the title has `tabIndex={-1}` and no focus ring, so the page can focus it after a press, as what a screen reader announces). `Alert` gains a `success` variant and `StatusIndicator` a `success` tone, for an outcome the person wanted (`signal` stays the live mint). `Step` gains a `failed` state, with a cross and a "Failed:" label for screen readers (`failedLabel`). New recipes: `Patterns/Approval` (waiting, in progress, done, failed; on a phone the Approve and Decline buttons stack, each the full width), the screens the MCP front door's approval page and any other owner approval are built from, and `Tankster/Outcome`. The agent guide gains rule 13 (looks belong to the design system, behaviour to the product) and rule 14 (every flow ends on an outcome: the page moves focus to its heading and keeps the `role="status"` region in place, updating it in place); "An outcome is a heading" says a page that closes itself waits at least 20 seconds and says so once inside the status region.

### Patch Changes

- b5a46b0: Everything clickable shows the pointer. Tailwind 4's preflight leaves buttons on the browser's default arrow, and shadcn/ui's components do not add it back, so buttons, switches and other controls looked inert. The base layer now gives every enabled button, `[role="button"]`, switch, tab, menu item and option, `<summary>`, `<select>`, checkbox, radio, file and colour input, and any label wrapping a checkbox or radio, `cursor: pointer` and `touch-action: manipulation` (no double-tap zoom on a control). The same controls, and any other input or text area, get `cursor: not-allowed` when they are `disabled` or `aria-disabled="true"`, and a file input's button follows its input. A disabled `Button` from `@tanksterai/react` keeps shadcn/ui's `pointer-events: none`, so the pointer passes through it to whatever is underneath. Utilities still win, so `cursor-grab` or `cursor-not-allowed` on an element keeps working. Agent guide rule 12.
- 86fe9e9: The stylesheet takes its classes only from the components, the stories and the recipes. Tailwind was also scanning the package's own README, agent guide and changelog, and turned words in them into utilities: the changelog's mention of `cursor-grab` and `cursor-not-allowed` would have shipped both in 1.1.0 and in its public API. Nothing a component, story or recipe uses changes; the compiled stylesheet is byte for byte what it was before the changelog was written.

## 1.0.2

### Patch Changes

- 50dc9e8: Keep Geist and the 16 px base on Chrome extension pages. Chrome injects `body { font-family: …; font-size: 75% }` into every extension page as an unlayered stylesheet, which beat the base layer's body type, so an extension's popup and settings page showed Chrome's UI font at 12 px. `tankster.css` now restates the body's font family and size outside its layers. Pages that do not set type on `<body>` render the same as before. A type utility on `<body>`, or a product's own `body` font or size rule, now loses to it: set type on a wrapper inside `<body>` (the agent guide says so).

## 1.0.1

No changes in this release.

## 1.0.0

### Major Changes

- 5019045: First release of Tankster UI · Ember Glass as three packages: `@tanksterai/tokens` (DTCG 2025.10 source built with Style Dictionary to tokens.css, the `--tk-*` migration aliases in tankster.css, tokens.json and SHA256SUMS), `@tanksterai/css` (one pre-compiled stylesheet, self-hosted Geist fonts, a Tailwind theme, HTML recipes, head recipes, the `@tanksterai/css/jsonld` helper and the agent guide) and `@tanksterai/react` (the React 19 components on Base UI). Adds the Dialog, Meter, Steps, the orbit chip, field error states and the solid danger button, and the success, raised-surface, divider and solid-danger roles with the spacing, radius and motion scales from design-tokens.
