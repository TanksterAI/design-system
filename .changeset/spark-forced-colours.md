---
"@tanksterai/css": patch
---

Fix the Ember spark player (`createSpark`) so it does nothing in forced colours, as its header says: it now checks `(forced-colors: active)` next to `prefers-reduced-motion` and creates no overlay. A missing `matchMedia` no longer throws.
