---
"@tanksterai/tokens": minor
"@tanksterai/css": minor
"@tanksterai/react": minor
---

The site frame for a marketing site, and motion for pages and disclosures:

- `SiteHeader floating`: a glass pill that stays at the top as the page scrolls, carried unchanged across page transitions.
- `SiteNav menu="sheet"`: on a phone, a full-screen sheet on the native modal `<dialog>`, opened and closed by invoker commands with no script. It keeps keyboard focus inside it, makes the page behind it inert, closes on Escape and returns focus to Menu. Menu and Close sit in the same place. It is named by a hidden `site-menu-title` heading. `sheet` and `sheetBrand` set what it shows; the default `menu="panel"` is unchanged. Its bar and links sit on glass over the page's glow. Invoker commands need Chrome 135, Firefox 144 or Safari 26.2: a product that uses the sheet ships the invokers polyfill under its own CSP nonce, or keeps the panel. Mark one link per page `current`: two pills cancel a page transition.
- `SiteMenuGroup` (a labelled list) and `SiteMenuLink` (a large link with a line on what it holds) fill the sheet.
- `SiteNavLink look="pill"`: the current page as a filled pill, with `view-transition-name: nav-pill`.
- `@tanksterai/css/transitions.css`, opt in: cross-document page transitions (the page cross-fades and settles; the header stays; the pill runs to the new page). A file of its own, so an app's screens never animate between pages unless it asks.
- `Collapsible` opens and closes by growing to its content's height where the browser supports `::details-content` and `interpolate-size`, and at once under reduced motion.
- `@tanksterai/css/ui-checks`: `layoutProblems`, `checkLayout` and `checkAccessibility` switch that opening off while they measure (through CSSOM, so it holds under a nonce-only CSP, and they report it if it does not take), so a disclosure just opened on a rendered page is measured, and checked by axe, at its full height rather than as still closed.
- Forced colours: the sheet's Close button and links get the system focus outline; the current sheet link keeps an outline.
