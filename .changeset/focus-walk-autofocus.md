---
"@tanksterai/css": patch
---

`checkFocusIndicators` no longer reports, now and then, that focus leaves an `autofocus` control "as soon as it arrives" (WCAG failure F55) on a page that has only just loaded. The browser applies `autofocus` in its next rendering update, which could come after the check had cleared focus; the check now waits for that update first. Nothing it measures has changed.
