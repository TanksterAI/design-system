// Chrome injects its own stylesheet into every extension page (browser-relay's popup and settings
// page): `body { font-family: <its UI font>; font-size: 75% }`, unlayered, ahead of the page's own
// sheets. Modelled here by a <style> put first in <head>, before the built tankster.css: the body must
// still get Geist and the 16 px base, in every display mode.
import { expect, test } from "vitest"

import "@tanksterai/css/fonts.css"
import "@tanksterai/css/tankster.css"

test("Chrome's injected extension-page sheet does not win the body's font or size", () => {
  const injected = document.createElement("style")
  injected.textContent = "body{font-family:Arial,sans-serif;font-size:75%}"
  document.head.prepend(injected)
  try {
    const body = getComputedStyle(document.body)
    expect(body.fontSize).toBe("16px")
    expect(body.fontFamily.startsWith('"Geist Variable"'), body.fontFamily).toBe(true)
  } finally {
    injected.remove()
  }
})
