---
"@tanksterai/css": minor
---

Document and test a three-level glass scale: surface, popover and modal. `glass` is the popover level and is unchanged. New `glass-surface` (the glass fill and edge with no blur, for panels that are part of the page) and `glass-modal` (a near-opaque popover fill with a 24 px blur, for dialogs and sheets over a scrim) join it, with `--glass-blur-modal` and `--glass-modal-fill`. Blur is reserved for the two overlay levels, a test holds every backdrop blur to 24 px and saturation to 160%, and every level keeps the same four fallbacks (no backdrop-filter, reduced transparency, more contrast, forced colours). Text on each level is held to 4.5:1 over the brightest glow.
