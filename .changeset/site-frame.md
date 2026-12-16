---
"@tanksterai/react": minor
"@tanksterai/css": minor
---

Add the frame of a public website: `SiteHeader`, `SiteBrand`, `SiteNav` and `SiteNavLink`, `SiteFooter` (`SiteFooterText`, `SiteFooterLinks`, `SiteFooterLink`) and `PageHeader` (`PageEyebrow`, `PageTitle`, `PageLede`).

- On a phone the header's links fold into a Menu button that opens a native popover (no script; it closes on Escape or a click outside and returns focus to the button). From `md` up they sit in a row. Every link is a 44 px target on a phone. The current page is `aria-current="page"` and is heavier and underlined, never colour alone. A page has one `SiteNav`: its menu has the fixed id `site-menu`.
- The footer carries the legal words once and the policy links; the page header is an optional eyebrow, the page's one `h1` and a lede.
- None takes a `style` prop. The forced-colours focus rule covers the new focusable parts, and the menu panel and current link keep an edge and an outline there.
- Agent guide rule 16 says how to compose them. The stylesheet budget is raised from 14,600 to 16,159 bytes gzipped (this build is 14,690).
