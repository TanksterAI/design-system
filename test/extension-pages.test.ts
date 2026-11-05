// Chrome extension pages (browser-relay's popup and settings page) get a stylesheet Chrome injects
// itself, `body { font-family: <its UI font>; font-size: 75% }`, unlayered, so it beats every layer of
// tankster.css. The stylesheet restates the body's type outside its layers so those pages keep Geist
// and the 16 px base like any other page.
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

test("the restated values are the base layer's own, so other pages render as before", () => {
  const base = css.match(/@layer base\{[^]*?body\{([^}]*)\}/)?.[1] ?? ""
  expect(base).toContain("font-family:var(--font-family-sans)")
})
