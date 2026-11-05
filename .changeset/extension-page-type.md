---
"@tanksterai/css": patch
---

Keep Geist and the 16 px base on Chrome extension pages. Chrome injects `body { font-family: …; font-size: 75% }` into every extension page as an unlayered stylesheet, which beat the base layer's body type, so browser-relay's popup and settings page showed Chrome's UI font at 12 px. `tankster.css` now restates the body's font family and size outside its layers. Pages that do not set type on `<body>` render the same as before. A type utility on `<body>`, or a product's own `body` font or size rule, now loses to it: set type on a wrapper inside `<body>` (the agent guide says so).
