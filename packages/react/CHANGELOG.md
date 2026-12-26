# @tanksterai/react

## 1.16.0

### Minor Changes

- 2ea1a56: The lightning answers touch as well as the mouse. `@tanksterai/css/spark` gains `listen()` (buttons, header and menu links, the menu and disclosures opening, cells, linked cards and radio groups outside a Segmented; a scrolling finger draws nothing), `press()` and `arrive()` (the strike along the header on the page a link opened). A strike over an open sheet or dialog is drawn inside it. On the light theme the lightning reads as ember, not brown.

### Patch Changes

- Updated dependencies [2ea1a56]
- Updated dependencies [afa2e6e]
  - @tanksterai/css@1.16.0

## 1.15.0

### Minor Changes

- 425b9fa: `Segmented` takes a `level`: `surface` gives a filter that is part of the page the glass scale's surface level (`glass-surface`: the same fill and edge, no backdrop blur), in React and as the `components-segmented--surface` recipe. The default, `popover`, is unchanged.

### Patch Changes

- Updated dependencies [396f07d]
- Updated dependencies [425b9fa]
  - @tanksterai/css@1.15.0

## 1.14.0

### Patch Changes

- f09f9b6: Build the stylesheet with Tailwind CSS 4.3.5.
- Updated dependencies [45e6b3c]
- Updated dependencies [f09f9b6]
  - @tanksterai/css@1.14.0

## 1.13.2

### Patch Changes

- 8d0299b: Comments and older changelog entries no longer carry names that belong to other work, and the names test now reads spaced, three-word and in-hyphen forms.
- Updated dependencies [8d0299b]
  - @tanksterai/css@1.13.2

## 1.13.1

### Patch Changes

- 4e3ad6a: The agent guide, sample content, generated recipes, comments and changelogs now use generic names in their examples.
- c445ee6: Update lucide-react to 1.84.0 and tailwind-merge to 3.7.1.
- Updated dependencies [4e3ad6a]
- Updated dependencies [c445ee6]
  - @tanksterai/css@1.13.1

## 1.13.0

### Patch Changes

- Updated dependencies [c4b5ae4]
- Updated dependencies [63c0a21]
- Updated dependencies [994efad]
  - @tanksterai/css@1.13.0

## 1.12.1

### Patch Changes

- 9f1585e: Stop `AmbientBackdrop` stretching into tall bands on long pages. Its glows are now sized by the screen instead of the page, and sit in the first and last screen. A page one screen tall looks the same, except while a phone's address bar is showing: the glows are then sized by the taller screen (`lvh`), so they are a little larger, and clipped by the backdrop. An area shorter than one screen does change: its glows now fill the box, as a stronger wash. A product that carries a copy of this markup, or of the `document.html` recipe, needs the new copy.
- Updated dependencies [9f1585e]
  - @tanksterai/css@1.12.1

## 1.12.0

### Minor Changes

- be17886: Add the data-visualisation palette to Ember Glass, in both themes. Six ordered categorical roles (`series-1` … `series-6`: equal lightness band, spaced hue, ordered so neighbours stay apart under colour-vision deficiency), a five-step sequential ramp (`ramp-1` … `ramp-5`, weakest to strongest against the surface), a diverging pair (`diverge-low`, `diverge-high`) and a `gridline` role, each with Tailwind utilities (`fill-series-1`, `stroke-gridline`, `bg-ramp-3`). `Patterns/Chart` shows a line chart and a bar chart in plain SVG with direct labels, a line style and marker per series, a one-sentence summary and a table alternative. Each series, ramp step and diverging end reaches 3:1 as a graphic on glass, glass-inset, popover and the background; each series reaches 4.5:1 as label text; the gridline has its own 1.5:1 floor and is quieter than every series, so it is not held to 3:1; neighbouring series are at least 0.06 apart in OKLab for normal vision and for simulated protanopia, deuteranopia and tritanopia. Additive: `chart-1` … `chart-5` are unchanged. The chart recipes carry `{{chart-id}}` where a chart's id goes; give each copy its own.
- 42a1a78: Add `checkFocusIndicators` to `@tanksterai/css/ui-checks`, and an opt-in `focus` option to `defineUiChecks` (off by default; pass `true` or `{ maxStops }`). It presses Tab through each route and compares every stop before and after focus: it fails a stop whose focus adds no outline, ring or opaque border change, one painted below 85% opacity (this check's threshold), one under 3:1 against the surface beside it, or one whose colour it cannot parse. The walk follows open shadow roots and same-origin frames, counts a date or time input as one stop, and reports a cross-origin frame as not checked. It reports when `maxStops` ends the walk early; `maxStops` must be a positive integer. Products that want the check add `focus: true` after they move to this release.
- f5b3548: Controls that did not answer the mouse now do. On hover: `Switch` (its edge), `CollapsibleTrigger` (an underline), `SiteBrand` and `WorkToken` (the accent fill), and the `secondary` `Button` (its edge: the fill alone did not show in the light theme). On press, the same slight shrink as `Button`: `TabsTrigger`, `CollapsibleTrigger`, `NavLink`, `WorkToken`, the link in a table heading and the site frame's links and buttons. Nothing looks different at rest.
- abd1104: Add `checkInteractionStates` to `@tanksterai/css/ui-checks`, and an opt-in `states` option to `defineUiChecks` (off by default; pass `true` or `{ hoverExempt, maxControls }`). It hovers and presses every interactive control with a real mouse and fails one whose colour, background, border, shadow, outline, text decoration, opacity or transform (`scale`, `translate` and `rotate` too) does not change (on hover, and again on press); text fields, range, colour and hidden inputs, what is already chosen (a checked radio, the selected tab, the current page's link) and `data-hover-exempt` controls are exempt (`HOVER_EXEMPT`, which a product can extend); a native `select` is not. Only what is painted counts. It opens each `<details>` and closed dialog, and reports a page with no control to check and controls in a shadow root or a frame. Disabled controls (`disabled` or `aria-disabled`) must be marked inactive, must not show the pointer cursor and must not trap focus. Clicks, submits and mouse and pointer presses are cancelled while it runs: ahead of every handler of the page's own under `defineUiChecks`, or when `guardInteractions(page)` runs before `page.goto`; on a page that was already open, a capture listener on `window` still runs. Hover, focus and key handlers always run, so point it at test data, never a live account. Run one check per page at a time: a second one started meanwhile, `checkFocusIndicators` included, throws. Stacked on the focus-indicator check; products that want it add `states: true` after they move to this release. The library's own recipes pass it in both themes, except for the gaps named in `test/ui-checks-recipes.test.ts`: links in `SiteFooterText` and inside sentences, and the press on a `Switch`, a `SegmentedOption` and a button that opens a dialog. Exempt those with `hoverExempt` or `data-hover-exempt` for now.

### Patch Changes

- 1fe65d9: Draw the site frame's links and buttons, the navigation and the scrollable table's focus ring in the full `ring` role. They used it at 40% opacity, which measured 1.9:1 on the light theme and 2.9:1 on dark, below the 3:1 the contrast contract proves for the role. Text fields now draw the same full ring on focus, an invalid field shows that ring when focused (it showed no focus indicator), and links and every other default outline use the full role (they were at 50%). A source test now fails a faded focus ring or outline, with no exemption.
- f5b3548: Show the chosen segment's and tab's words in forced colours (Windows High Contrast). The browser painted a plate of the fill's own colour behind them, so they were invisible (1:1). The chosen item, and what is inside it, now sets its own system colours.
- Updated dependencies [be17886]
- Updated dependencies [fe2dca0]
- Updated dependencies [42a1a78]
- Updated dependencies [1fe65d9]
- Updated dependencies [f5b3548]
- Updated dependencies [f5b3548]
- Updated dependencies [abd1104]
  - @tanksterai/css@1.12.0

## 1.11.0

### Minor Changes

- f273100: Visual change: `AskPanel`'s hint now says "Asking does not approve or refuse this request." in place of "Asking changes nothing about this request."; pass `askingNote` to say it your own way. `AskPanel` also takes `waitingLabel`, `limitLabel` and `remainingLabel` for its other fixed sentences, `level` (2 or 3) for its heading and `id` to keep separately rendered panels apart, and its section is now a region named by the heading. `method="get"` still works but is discouraged.

### Patch Changes

- Updated dependencies [f273100]
  - @tanksterai/css@1.11.0

## 1.10.1

### Patch Changes

- Updated dependencies [6e1ff00]
  - @tanksterai/css@1.10.1

## 1.10.0

### Minor Changes

- 4c5c4b6: Add `AskPanel`: the owner's questions to an agent under an approval, with the answers quoted as the agent's claims. It posts a native form (no script), says how many questions are left, and wires its error to the field.
- 934a407: Add motion tokens by role. Durations `--duration-feedback` (150 ms), `--duration-state` (250 ms), `--duration-overlay` (450 ms) and `--duration-hero` (700 ms, once per screen); matching easings `--easing-feedback`, `-state`, `-overlay`, `-hero` and a new `--easing-exit`; an exit factor `--motion-exit-factor` (0.6) and a stagger ceiling `--motion-stagger-step` / `--motion-stagger-ceiling`. Tailwind gets `duration-feedback|state|overlay|hero` (and `-exit` variants) and `ease-feedback|state|overlay|hero|exit`. Components adopt them only where the value was already the same, so nothing looks different. The 1.9.0 utilities `duration-150` and `duration-(--duration-base)` stay as deprecated aliases with the same values, so nothing that uses them breaks; they are removed in a future major. `test/budgets.test.ts` now checks the tokens, bans `transition: all` and keeps the infinite-animation cap.

### Patch Changes

- 84c5682: Darken the light theme's `--destructive` from `oklch(0.48 0.18 25)` to `oklch(0.47 0.18 25)`, so destructive text on the 20% destructive tint over the raised surface (the destructive button's hover tint) reaches 4.5:1 (it measured 4.41:1). This is a value correction to meet the existing contrast contract, not a new or renamed token, so it is a patch. The dark theme is unchanged.
- b725df9: The relay popup recipe's status region is `aria-atomic="false"`, so a change to the wake line is read alone instead of the whole card, and `StatusIndicator`'s docs say to keep buttons outside a live region. The recipe gate now fails any live region that contains a button.
- Updated dependencies [4c5c4b6]
- Updated dependencies [1faa318]
- Updated dependencies [84c5682]
- Updated dependencies [b725df9]
- Updated dependencies [934a407]
- Updated dependencies [b725df9]
- Updated dependencies [730463b]
- Updated dependencies [15dba97]
  - @tanksterai/css@1.10.0

## 1.9.0

### Patch Changes

- Updated dependencies [7cb7e42]
  - @tanksterai/css@1.9.0

## 1.8.0

### Minor Changes

- 781029e: `Segmented` and `Tabs`, with an indicator that slides to the chosen option.
  
  - `Segmented` and `SegmentedOption`: a choice between a few options on native radio buttons, so it renders the same on the server, works without JavaScript, submits with its form and is read as a radio group. `legend` names the group.
  - `Tabs`, `TabsList`, `TabsTrigger` and `TabsContent`: one panel of several. The first tab (or `defaultValue`) is chosen when the page is rendered, so its panel is there before any script runs. Arrow keys, Home and End move between tabs.
  - The indicator is one element that CSS anchors to the chosen option (`data-spark-scope`, `data-slot="spark"`), so there is no inline style. Browsers without anchor positioning fill the chosen option itself; nothing moves under reduced motion; forced colours use Highlight.

### Patch Changes

- Updated dependencies [781029e]
  - @tanksterai/css@1.8.0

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

### Patch Changes

- Updated dependencies [55e901d]
  - @tanksterai/css@1.7.0

## 1.6.0

### Minor Changes

- e9232ce: Add the floor parts: `FloorGrid`, `FloorCorner`, `FloorStation`, `FloorLine`, `FloorCell` and `WorkToken` (work moving through stations, each state said in words first), `LineStrip` (a line at a glance for a phone), `BudgetRibbon` and `BudgetItem` (allowances led by the next wall), `Scrubber` (a replay control on a native range input), and `CommandBar`, `Plan`, `PlanStep` and `ContextPane` (asking an agent and the numbered plan it returns). The forced-colours focus rule covers the new focusable parts.
- 467877e: Add the frame of a public website: `SiteHeader`, `SiteBrand`, `SiteNav` and `SiteNavLink`, `SiteFooter` (`SiteFooterText`, `SiteFooterLinks`, `SiteFooterLink`) and `PageHeader` (`PageEyebrow`, `PageTitle`, `PageLede`).
  
  - On a phone the header's links fold into a Menu button that opens a native popover (no script; it closes on Escape or a click outside and returns focus to the button). From `md` up they sit in a row. Every link is a 44 px target on a phone. The current page is `aria-current="page"` and is heavier and underlined, never colour alone. A page has one `SiteNav`: its menu has the fixed id `site-menu`.
  - The footer carries the legal words once and the policy links; the page header is an optional eyebrow, the page's one `h1` and a lede.
  - None takes a `style` prop. The forced-colours focus rule covers the new focusable parts, and the menu panel and current link keep an edge and an outline there.
  - Agent guide rule 16 says how to compose them. The stylesheet budget is raised from 14,600 to 16,159 bytes gzipped (this build is 14,690).

### Patch Changes

- Updated dependencies [e9232ce]
- Updated dependencies [467877e]
  - @tanksterai/css@1.6.0

## 1.5.0

### Minor Changes

- 1241b40: Add `UncertaintyMeter` (how much of a request is understood, in words: Known, Partly known, Not known, with what is not known listed under it; an unknown is hollow and dashed, never green or red) and `Evidence` (a claim that opens, on the native `<details>`, to the request field and value it came from).

### Patch Changes

- Updated dependencies [1241b40]
  - @tanksterai/css@1.5.0

## 1.4.0

### Minor Changes

- e90a79d: Add `RichText`: free-flowing words with structure (paragraphs, numbered and bulleted lists, bold, inline code) for a fact whose value is more than one line, such as the statements an approval would grant. The product builds plain elements from text; the component styles them by element.

### Patch Changes

- Updated dependencies [e90a79d]
  - @tanksterai/css@1.4.0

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
- Updated dependencies [014dd77]
- Updated dependencies [778a154]
  - @tanksterai/css@1.3.0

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

### Patch Changes

- Updated dependencies [c5a1d77]
- Updated dependencies [bcc9c84]
- Updated dependencies [358e369]
  - @tanksterai/css@1.2.0

## 1.1.0

### Minor Changes

- 48b5f05: Outcomes, and a pattern for approvals. A flow that changes something now ends on an unmistakable result instead of a greyed-out button: the new `Outcome` component (a large icon in a tinted ring, a heading and what happened, in `success`, `danger`, `warning` and `neutral` tones; `level` sets the heading level; the title has `tabIndex={-1}` and no focus ring, so the page can focus it after a press, as what a screen reader announces). `Alert` gains a `success` variant and `StatusIndicator` a `success` tone, for an outcome the person wanted (`signal` stays the live mint). `Step` gains a `failed` state, with a cross and a "Failed:" label for screen readers (`failedLabel`). New recipes: `Patterns/Approval` (waiting, in progress, done, failed; on a phone the Approve and Decline buttons stack, each the full width), the screens the MCP front door's approval page and any other owner approval are built from, and `Tankster/Outcome`. The agent guide gains rule 13 (looks belong to the design system, behaviour to the product) and rule 14 (every flow ends on an outcome: the page moves focus to its heading and keeps the `role="status"` region in place, updating it in place); "An outcome is a heading" says a page that closes itself waits at least 20 seconds and says so once inside the status region.

### Patch Changes

- Updated dependencies [b5a46b0]
- Updated dependencies [b5a46b0]
- Updated dependencies [48b5f05]
- Updated dependencies [86fe9e9]
  - @tanksterai/css@1.1.0

## 1.0.2

### Patch Changes

- Updated dependencies [50dc9e8]
  - @tanksterai/css@1.0.2

## 1.0.1

### Patch Changes

- 1244ff7: Update `lucide-react` from 1.61.0 to 1.64.0. No component's icons, props or markup change.
- @tanksterai/css@1.0.1

## 1.0.0

### Major Changes

- 5019045: First release of Tankster UI · Ember Glass as three packages: `@tanksterai/tokens` (DTCG 2025.10 source built with Style Dictionary to tokens.css, the `--tk-*` migration aliases in tankster.css, tokens.json and SHA256SUMS), `@tanksterai/css` (one pre-compiled stylesheet, self-hosted Geist fonts, a Tailwind theme, HTML recipes, head recipes, the `@tanksterai/css/jsonld` helper and the agent guide) and `@tanksterai/react` (the React 19 components on Base UI). Adds the Dialog, Meter, Steps, the orbit chip, field error states and the solid danger button, and the success, raised-surface, divider and solid-danger roles with the spacing, radius and motion scales from design-tokens.

### Patch Changes

- Updated dependencies [5019045]
  - @tanksterai/css@1.0.0
