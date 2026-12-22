---
"@tanksterai/css": patch
---

`checkFocusIndicators` and `checkInteractionStates` no longer wait for ever on a page whose clock is stopped (Playwright's `page.clock.pauseAt()`, or virtual time paused over CDP). A step that gets no answer for 10 seconds, measured outside the page, now ends the check with an error that names the cause and the way out (`page.clock.resume()`), and the page is put back as it was. What the checks measure has not changed.
