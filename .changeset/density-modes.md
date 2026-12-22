---
"@tanksterai/css": minor
---

Add density modes. `data-density="compact"` or `"comfortable"` on any element remaps the spacing and control heights of the Button (default and icon sizes), Input, Table, Field and list rows (SettingRow) inside it; `"default"` switches a region back: each control keeps the size its own classes give it. Pages without the attribute are unchanged. Compact controls are 2rem (32 px at the browser's default 16 px root size, where they clear the 24 px target floor) and apply only where the primary pointer is not coarse: under `pointer: coarse` compact keeps the default sizes. Comfortable controls are 2.75rem (44 px). The attribute and classes only: no inline styles.
