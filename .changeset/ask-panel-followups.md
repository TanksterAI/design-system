---
"@tanksterai/tokens": minor
"@tanksterai/css": minor
"@tanksterai/react": minor
---

Visual change: `AskPanel`'s hint now says "Asking does not approve or refuse this request." in place of "Asking changes nothing about this request."; pass `askingNote` to say it your own way. `AskPanel` also takes `waitingLabel`, `limitLabel` and `remainingLabel` for its other fixed sentences, `level` (2 or 3) for its heading and `id` to keep separately rendered panels apart, and its section is now a region named by the heading. `method="get"` still works but is discouraged.
