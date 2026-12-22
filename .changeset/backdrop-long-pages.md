---
"@tanksterai/css": patch
"@tanksterai/react": patch
"@tanksterai/tokens": patch
---

Stop `AmbientBackdrop` stretching into tall bands on long pages. Its glows are now sized by the screen instead of the page, and sit in the first and last screen. A page one screen tall looks the same. An area shorter than one screen does change: its glows now fill the box, as a stronger wash. A product that carries a copy of this markup, or of the `document.html` recipe, needs the new copy.
