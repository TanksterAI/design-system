---
"@tanksterai/css": patch
---

The stylesheet takes its classes only from the components, the stories and the recipes. Tailwind was also scanning the package's own README, agent guide and changelog, and turned words in them into utilities: the changelog's mention of `cursor-grab` and `cursor-not-allowed` would have shipped both in 1.1.0 and in its public API. Nothing a component, story or recipe uses changes; the compiled stylesheet is byte for byte what it was before the changelog was written.
