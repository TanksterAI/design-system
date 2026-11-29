---
"@tanksterai/tokens": minor
"@tanksterai/react": minor
"@tanksterai/css": minor
---

Console building blocks, for operator consoles (the Rhapsode Console first):
- `StatGroup` and `Stat`: headline numbers as a description list; a change says its direction in words ("Up:", "Down:", "No change:") and its tone says whether that is good. The value rises in once.
- `Table` (with `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`, `TableCell`, `TableCaption`), after shadcn/ui's: the container is a named region that takes focus, so a wide table scrolls sideways from the keyboard. A sortable `TableHead` takes `sortHref` and `sort`: a link with a direction glyph, and `aria-sort`. A selected row is `data-state="selected"`.
- `Empty` (with `EmptyHeader`, `EmptyMedia`, `EmptyTitle`, `EmptyDescription`, `EmptyContent`), after shadcn/ui's.
- `Timeline` and `TimelineItem`: what happened, newest first, each with a `<time>` and a tone. A toned entry must have a `status` in words (shown and read; a bare number is no state word), so its state never rests on colour; without one at run time, its tone's word (`toneLabel`) is shown instead. A neutral entry's status may be a number.
- `Sparkline` and `sparklinePoints`: a trend line drawn on the server from SVG attributes, named in words; it draws in once (`animate-draw`, a new keyframe).
- `Nav`, `NavList`, `NavItem`, `NavLink`: bottom tabs on a phone and a rail from `md` up (`placement="app"` fixes it clear of the home indicator and sticks it; `NavInset` keeps the page's last content clear of the bar); the current page is `aria-current="page"` with an indicator, and a badge is read with what it counts.
None of these takes a `style` prop (products render under a nonce-only CSP).
In forced colours, the focus rule covers `table-container`, `table-sort` and `nav-link`, the current nav link keeps a Highlight indicator and an outline, and the sparkline is drawn in CanvasText.
