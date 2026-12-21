// The embedded sheet's font parsing: every @font-face must be one flat block with a local woff2, or the build
// refuses; a nested brace would otherwise split a rule and leave a stray brace in the sheet.
import { describe, expect, test } from "vitest"

import { renderEmbeddedSheet } from "../packages/css/scripts/embed-sheet.mjs"

const woff2 = () => Buffer.from([0x77, 0x4f, 0x46, 0x32])
const parts = (fontsCss: string) => ({
  css: "/* css */",
  fontsCss,
  woff2,
  licence: (name: string) => `licence ${name}`,
})
const flat = `@font-face {\n  font-family: "Geist Variable";\n  src: url(./fonts/geist-latin-wght-normal.woff2) format("woff2-variations");\n}\n`

describe("the embedded sheet's font parsing", () => {
  test("a flat @font-face with a local woff2 embeds (positive control)", () => {
    const out = renderEmbeddedSheet(parts(flat))
    expect(out).toContain('url("data:font/woff2;base64,')
    expect(out.startsWith("/* css */\n/* LICENSE-Geist.txt\n")).toBe(true)
  })

  test("a block with a nested brace is refused, not split", () => {
    const nested = `@font-face {\n  font-family: "Geist Variable";\n  @supports (x: y) { src: url(./fonts/a.woff2) }\n}\n`
    expect(() => renderEmbeddedSheet(parts(nested))).toThrow(/nested brace|@font-face rules/)
  })

  test("a @font-face the pattern cannot parse is refused by the count", () => {
    // The second rule has no braces, so the pattern cannot see it.
    const counted = `@font-face { src: url(./fonts/a.woff2) }\n@font-face src: url(./fonts/b.woff2);\n`
    expect(() => renderEmbeddedSheet(parts(counted))).toThrow(/@font-face rules/)
  })
})
