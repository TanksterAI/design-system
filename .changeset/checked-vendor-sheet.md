---
"@tanksterai/css": minor
---

Publish a checked copy of the embedded stylesheet. `dist/tankster.embedded.css` is `tankster.css` with the Geist and Geist Mono faces embedded as woff2 data URLs (the sheet the consumers vendor: one file, no network for the typeface). `dist/tankster.css.ts` is that sheet as a TypeScript module whose header names its generator, its source and version, and the sha256 of its body, and `dist/tankster.css.sha256` holds that hash in sha256sum format. The body hash is the release checksum of `tankster.embedded.css`, so a consumer can vendor the same bytes and a reviewer can verify them. No existing file or export changes: `tankster.css` and `fonts.css` are unchanged.
