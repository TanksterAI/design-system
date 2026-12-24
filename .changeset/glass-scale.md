---
"@tanksterai/css": minor
"@tanksterai/tokens": minor
---

Document and test a three-level glass scale: surface, popover and modal. `glass` is the popover level and is unchanged. New `glass-surface` (the glass fill and edge with no blur, for panels that are part of the page) and `glass-modal` (the popover at 92% with a 24 px blur, for dialogs and sheets over a scrim) join it, with two new tokens, `--glass-modal` and `--glass-blur-modal`. Blur is reserved for the two overlay levels, a test holds every backdrop blur to 24 px and saturation to 160%, and every level keeps the same four fallbacks (no backdrop-filter, reduced transparency, more contrast, forced colours). Text on each level is held to 4.5:1 over the brightest glow and over a dialog's scrim.

`tankster.css` no longer carries the spaces Tailwind's minifier leaves after commas and around `*` and `/` inside `var()` values, so the new levels fit the existing size budget. No declaration changed.
