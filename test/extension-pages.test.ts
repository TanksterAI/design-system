// Chrome extension pages (browser-relay's popup and settings page) get a stylesheet Chrome injects
// itself, `body { font-family: <its UI font>; font-size: 75% }`, unlayered, so it beats every layer of
// tankster.css. The stylesheet restates the body's type outside its layers so those pages keep Geist
// and the 16 px base like any other page. test/browser/extension-pages.browser.test.ts checks the
// outcome in Chromium.
import { readFileSync } from "node:fs"
import path from "node:path"

import { expect, test } from "vitest"

const css = readFileSync(path.resolve(import.meta.dirname, "../packages/css/dist/tankster.css"), "utf8")
const RULE = "body{font-family:var(--font-family-sans);font-size:100%}"

test("tankster.css restates the body's font and size outside every layer and block", () => {
  const at = css.indexOf(RULE)
  expect(at, RULE).toBeGreaterThan(0)
  let depth = 0
  for (const ch of css.slice(0, at)) depth += ch === "{" ? 1 : ch === "}" ? -1 : 0
  expect(depth, "unlayered: not inside @layer, @media or another rule").toBe(0)
  expect(css.split(RULE).length - 1, "once").toBe(1)
})

test("the restated font is the base layer's own, so a page with a bare <body> renders as before", () => {
  // Only inside @layer base{…} (found by counting braces), so the restated rule itself can never be
  // what matches.
  const start = css.indexOf("@layer base{")
  expect(start, "@layer base").toBeGreaterThanOrEqual(0)
  let depth = 0
  let end = start
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    depth += css[i] === "{" ? 1 : css[i] === "}" ? -1 : 0
    if (depth === 0) {
      end = i
      break
    }
  }
  const base = css.slice(start, end + 1)
  expect(base).not.toContain(RULE)
  expect(base.match(/(?:^|[{}])body\{([^}]*)\}/)?.[1] ?? "", "the base layer's body rule").toContain("font-family:var(--font-family-sans)")
})
