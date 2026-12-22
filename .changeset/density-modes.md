---
"@tanksterai/css": minor
---

Add density modes. `data-density="compact"` or `"comfortable"` on a container remaps the control heights and spacing of the Button (default and icon sizes), Input, Table, Field and list rows (SettingRow) inside it, not of the element that carries it. The nearest region decides; `"default"` ends one, and what it holds keeps its own sizes. An unknown value is ignored: the region around it, if any, carries on. Pages without the attribute are unchanged. Compact controls are 2rem (32 px at the browser's default 16 px root size, where they clear the 24 px target floor). Under `pointer: coarse` compact does nothing, so no control gets smaller on a touch screen. Comfortable controls are 2.75rem (44 px). In a region the density wins over size classes; a product's own unlayered rule competes with it as usual. It uses `@scope` (Chrome 118, Safari 17.4, Firefox 146); an older browser shows the default sizes. The attribute and classes only: no inline styles.
