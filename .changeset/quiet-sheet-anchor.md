---
"@tanksterai/css": patch
---

The checked sheet module (`tankster.css.ts`) now starts with a `cerberus-generated` header naming the sha256 of every byte after it, and the repository commits the same hash as the release anchor in `dist/SHA256SUMS`, so a reviewer can verify a vendored copy. The embedded sheet no longer rewrites an apostrophe inside a font name, and no longer reads a `/*` inside an unquoted `url()` as a comment. The built stylesheets are unchanged by this.
