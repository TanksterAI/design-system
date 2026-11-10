---
"@tanksterai/css": patch
---

Everything clickable shows the pointer. Tailwind 4's preflight leaves buttons on the browser's default arrow, and shadcn/ui's components do not add it back, so buttons, switches and other controls looked inert. The base layer now gives every enabled button, `[role="button"]`, switch, tab, menu item and option, `<summary>`, `<select>`, checkbox, radio, file and colour input, and any label wrapping a checkbox or radio, `cursor: pointer` and `touch-action: manipulation` (no double-tap zoom on a control). A disabled control gets `cursor: not-allowed`. Utilities still win, so `cursor-grab` or `cursor-not-allowed` on an element keeps working. Agent guide rule 12.
