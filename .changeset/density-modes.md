---
"@tanksterai/css": minor
---

Add density modes. `data-density="compact"` or `"comfortable"` on any element remaps the spacing and control heights of the Button (default and icon sizes), Input, Table, Field and list rows (SettingRow) in it; `"default"` switches a region back: each control keeps its own size. In a compact or comfortable region the density wins over size classes; a product's own unlayered rule competes with it as usual. It uses `@scope` (Chrome 118, Safari 17.4, Firefox 146); an older browser shows the default sizes. Pages without the attribute are unchanged. Compact controls are 2rem (32 px at the browser's default 16 px root size, where they clear the 24 px target floor) and apply only where the primary pointer is not coarse: under `pointer: coarse` compact keeps the default sizes. Comfortable controls are 2.75rem (44 px). The attribute and classes only: no inline styles.
