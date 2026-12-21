---
"@tanksterai/css": minor
---

Publish a checked copy of the stylesheet: `dist/tankster.css.ts` is `tankster.css` as a TypeScript module whose header names its generator, its source and version, and the sha256 of its body, and `dist/tankster.css.sha256` holds that hash in sha256sum format. The body hash is the release checksum of `tankster.css`, so a consumer can vendor the same bytes and a reviewer can verify them. No existing file or export changes.
