---
"@tanksterai/css": patch
"@tanksterai/react": patch
---

The relay popup recipe's status region is `aria-atomic="false"`, so a change to the wake line is read alone instead of the whole card, and `StatusIndicator`'s docs say to keep buttons outside a live region. The recipe gate now fails any live region that contains a button.
