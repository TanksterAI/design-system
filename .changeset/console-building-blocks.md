---
"@tanksterai/tokens": minor
"@tanksterai/react": minor
"@tanksterai/css": minor
---

Console building blocks, for operator consoles (the Rhapsode Console first):
- `StatGroup` and `Stat`: headline numbers as a description list; a change says its direction in words ("Up:", "Down:", "No change:") and its tone says whether that is good. The value rises in once.
- `Table` (with `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`, `TableCell`, `TableCaption`), after shadcn/ui's: the container is a named region that takes focus, so a wide table scrolls sideways from the keyboard. Sorting is a link in the header with `aria-sort`.
- `Empty` (with `EmptyHeader`, `EmptyMedia`, `EmptyTitle`, `EmptyDescription`, `EmptyContent`), after shadcn/ui's.
- `Timeline` and `TimelineItem`: what happened, newest first, each with a `<time>`, a status said in words and a tone.
- `Sparkline` and `sparklinePoints`: a trend line drawn on the server from SVG attributes, named in words; it draws in once (`animate-draw`, a new keyframe).
- `Nav`, `NavList`, `NavItem`, `NavLink`: bottom tabs on a phone and a rail from `md` up (`placement="app"` fixes and sticks it); the current page is `aria-current="page"` with an indicator, and a badge is read with what it counts.
The forced-colours focus rule now covers `table-container` and `nav-link`.
