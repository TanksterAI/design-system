---
"@tanksterai/css": minor
---

A favicon, the browser toolbar's colour and a pending state for forms.

- **`dist/favicon.svg`**: the Tankster mark exactly as the `Mark` component renders it, filled from the tokens and following the system theme. It is generated at build, so `mark.tsx` stays the mark's one source. The mark is provisional until the Tankster AI logo is final; changing it in `mark.tsx` changes the favicon.
- **Both head recipes** link `{{assets}}/favicon.svg` and set `<meta name="theme-color">` for the dark and light themes (the background role as sRGB hex). Under a nonce-only CSP, allow the favicon with `img-src 'self'`.
- **`form[aria-busy="true"]`**: its buttons show the progress cursor and fade while the page's own script blocks a second submit.
