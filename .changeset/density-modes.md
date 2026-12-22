---
"@tanksterai/css": minor
---

Add density modes. `data-density="compact"` or `"comfortable"` on any element remaps the spacing and control heights of the Button (default and icon sizes), Input, Table, Field and list rows (SettingRow) inside it; `"default"` names today's sizes and switches a region back. Pages without the attribute are unchanged. Compact controls are 32 px, above the 24 px target floor, and apply only where the primary pointer is not coarse: under `pointer: coarse` compact keeps the default sizes. Comfortable controls are 44 px. The attribute and classes only: no inline styles.
