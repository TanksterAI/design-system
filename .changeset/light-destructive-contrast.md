---
"@tanksterai/tokens": patch
"@tanksterai/css": patch
"@tanksterai/react": patch
---

Darken the light theme's `--destructive` from `oklch(0.48 0.18 25)` to `oklch(0.47 0.18 25)`, so destructive text on the 20% destructive tint over the raised surface (the destructive button's hover tint) reaches 4.5:1 (it measured 4.41:1). This is a value correction to meet the existing contrast contract, not a new or renamed token, so it is a patch. The dark theme is unchanged.
