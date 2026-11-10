---
"@tanksterai/css": minor
---

A favicon, the browser toolbar's colour and a pending state for forms.

- **`dist/favicon.svg`** (exported as `@tanksterai/css/favicon.svg`): the Tankster mark exactly as the `Mark` component renders it, filled from the tokens as sRGB hex (so every browser draws it) and following the system theme. It is generated at build, so `mark.tsx` stays the mark's one source, and the build fails on any element or attribute in the mark it cannot copy. The mark is provisional until the Tankster AI logo is final; changing it in `mark.tsx` changes the favicon.
- **Both head recipes** link `{{assets}}/favicon.svg` and set `<meta name="theme-color">` for the dark and light themes (the background role as sRGB hex). Serve `dist/favicon.svg` at `{{assets}}/favicon.svg`, and under a nonce-only CSP allow it with `img-src 'self'`.
- **`form[aria-busy="true"]`**: its buttons show the progress cursor, and the inactive ones fade. The page's own script sets `aria-busy="true"` on the form and `aria-disabled="true"` on its submit buttons at submit (not `disabled`, so the submitter's name and value are still sent), ignores a second submit, and clears both on `pageshow` when `event.persisted` and when the request fails; only an inactive button fades, so a faded button is always one WCAG exempts from the contrast minimum. The agent guide says how.
