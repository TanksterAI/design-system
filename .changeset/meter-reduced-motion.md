---
"@tanksterai/css": patch
---

Stop the Meter's fill transition under `prefers-reduced-motion`. The global rule's `*` does not reach `::-webkit-meter-optimum-value`, so the fill still animated for 1000ms; the meter's pseudo-elements are now in the rule.
