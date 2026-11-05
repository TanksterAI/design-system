---
"@tanksterai/css": patch
---

Keep Geist and the 16 px base on Chrome extension pages. Chrome injects `body { font-family: …; font-size: 75% }` into every extension page as an unlayered stylesheet, which beat the base layer's body type, so browser-relay's popup and settings page showed Chrome's UI font at 12 px. `tankster.css` now restates the body's font family and size outside its layers. Other pages render the same as before. Type utilities belong on a wrapper inside `<body>`, not on `<body>` itself.
