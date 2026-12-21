---
"@tanksterai/css": patch
---

Fix the primary button and the default badge in forced colours (Windows High Contrast) on the light theme. Their text stayed the theme's near-white on the system's white (about 1.02:1), so axe's colour-contrast rule failed. They now take the system's button colours (ButtonFace and ButtonText) inside the existing forced-colours block. Nothing outside forced colours changes, and no class, token, recipe or prop is removed or renamed.
