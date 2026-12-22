---
"@tanksterai/css": patch
---

`checkFocusIndicators` and `checkInteractionStates` no longer wait for ever on a page whose clock is stopped (Playwright's `page.clock.pauseAt()`, or virtual time paused over CDP). A step that gets no answer for 10 seconds, measured outside the page, now ends the check with an error that names the cause and the way out (`page.clock.resume()`), and the page is put back as it was. If putting it back fails too, or gets no answer within a further second, you still get the first error; its message then says the page may not be put back yet (a step already sent runs if the page answers). Focus is taken off what a failed focus walk left it on, and again after a key press that lands once the check has given up; that happens when the page answers, which can be just after the error. What the checks measure has not changed.
