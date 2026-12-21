// The embedded sheet's font parsing: every @font-face must be one flat block with a local woff2, or the build
// refuses; a nested brace would otherwise split a rule and leave a stray brace in the sheet.
import { readFileSync } from "node:fs"

import { describe, expect, test } from "vitest"

import { renderEmbeddedSheet, renderFontFace, stripComments } from "../packages/css/scripts/embed-sheet.mjs"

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
    expect(() => renderEmbeddedSheet(parts(nested))).toThrow(/nested brace/)
  })

  test("a @font-face the pattern cannot parse is refused, not dropped", () => {
    // The second rule has no braces, so the pattern cannot see it.
    const counted = `@font-face { src: url(./fonts/a.woff2) }\n@font-face src: url(./fonts/b.woff2);\n`
    expect(() => renderEmbeddedSheet(parts(counted))).toThrow(/outside flat|@font-face rules/)
  })

  test("a commented-out @font-face is not embedded", () => {
    const commented = `/* @font-face {\n  font-family: "Old";\n  src: url(./fonts/old.woff2) format("woff2");\n} */\n${flat}`
    const out = renderEmbeddedSheet(parts(commented))
    expect(out).not.toContain('"Old"')
    expect(out.match(/@font-face/g)?.length).toBe(1)
  })

  test("a font path that climbs out of dist/ is refused", () => {
    const climbing = `@font-face {\n  font-family: "Geist Variable";\n  src: url(./fonts/../../secret.woff2) format("woff2");\n}\n`
    expect(() => renderEmbeddedSheet(parts(climbing))).toThrow(/refused font path/)
  })

  test("an uppercase @FONT-FACE is embedded, not silently dropped", () => {
    const upper = `@FONT-FACE {\n  font-family: "Geist Variable";\n  src: url(./fonts/a.woff2) format("woff2");\n}\n`
    expect(() => renderEmbeddedSheet(parts(upper))).not.toThrow()
    expect(renderEmbeddedSheet(parts(upper))).toContain('url("data:font/woff2;base64,')
  })

  test("a face wrapped in @supports is refused, not embedded with its condition lost", () => {
    const wrapped = `@supports (x: y) {\n@font-face {\n  font-family: "Geist Variable";\n  src: url(./fonts/a.woff2) format("woff2");\n}\n}\n`
    expect(() => renderEmbeddedSheet(parts(wrapped))).toThrow(/outside flat|nested brace/)
  })

  test("a comment-like text inside a quoted name does not swallow the rule after it", () => {
    const quoted = `@font-face {\n  font-family: "x/*";\n  src: url(./fonts/a.woff2) format("woff2");\n}\n@font-face {\n  font-family: "*/";\n  src: url(./fonts/b.woff2) format("woff2");\n}\n`
    const out = renderEmbeddedSheet(parts(quoted))
    expect(out.match(/@font-face/g)?.length).toBe(2)
    expect(out).toContain('"x/*"')
    expect(out).toContain('"*/"')
  })

  test("a real face next to a comment still embeds, and an unterminated comment throws", () => {
    const beside = `/* note */\n${flat}/* another */\n`
    expect(renderEmbeddedSheet(parts(beside)).match(/@font-face/g)?.length).toBe(1)
    expect(() => stripComments("/* open")).toThrow(/unterminated comment/)
    expect(() => stripComments('a "open')).toThrow(/unterminated string/)
  })

  test("a string that runs into a newline is refused, not extended over the rule after it", () => {
    const runaway = `@font-face {\n  font-family: "open;\n}\n/* keep */ @font-face {\n  font-family: "x";\n  src: url(./fonts/a.woff2) format("woff2");\n}\n`
    expect(() => stripComments(runaway)).toThrow(/unterminated string/)
  })

  test.each([["CR", "\r"], ["FF", "\f"]])("a string that a bare %s ends is refused", (_name, nl) => {
    // Without the check, the string would close at the quote after the newline and pass.
    expect(() => stripComments(`a "x${nl}y" b`)).toThrow(/unterminated string/)
  })

  test("a backslash followed by CRLF is one continuation inside a string", () => {
    const text = 'a "x\\\r\ny" b'
    expect(stripComments(text)).toBe(text)
  })

  test("a single-quoted string keeps a comment-like run of characters", () => {
    const out = stripComments("a 'x/*' b /* c */ d")
    expect(out).toContain("'x/*'")
    expect(out).not.toContain("/* c */")
  })

  const face = (family: string, url = "./fonts/a.woff2") => `@font-face {\n  font-family: ${family};\n  src: url(${url}) format('woff2');\n}\n`

  test("an apostrophe inside a double-quoted name is kept", () => {
    const out = renderEmbeddedSheet(parts(face(`"O'Brien's Sans"`)))
    expect(out).toContain(`font-family: "O'Brien's Sans";`)
    expect(out).toContain('format("woff2")')
  })

  test.each([
    [`'He said "hi"'`, `"He said \\"hi\\""`],
    [`'O\\'Brien'`, `"O'Brien"`],
    [`'a\\\\b'`, `"a\\\\b"`],
    [`O\\'Brien`, `O\\'Brien`],
  ])("the name %s is written as %s", (written, expected) => {
    expect(renderEmbeddedSheet(parts(face(written)))).toContain(`font-family: ${expected};`)
  })

  test("a /* inside an unquoted url() is part of the url, not a comment", () => {
    const text = "a url(x/*y) b /* c */ URL( z/*w ) d"
    expect(stripComments(text)).toBe("a url(x/*y) b   URL( z/*w ) d")
    const out = renderEmbeddedSheet(parts(`${face(`"A"`, "./fonts/a/*b.woff2")}/* between */\n${face(`"B"`)}`))
    expect(out.match(/@font-face/g)?.length).toBe(2)
    expect(out).not.toContain("between")
  })

  test("a comment after a quoted url(), or after a name ending in url, is still removed", () => {
    expect(stripComments('url("x") /* c */')).toBe('url("x")  ')
    expect(stripComments("myurl(/* c */)")).toBe("myurl( )")
    expect(() => stripComments("url(x/*y")).toThrow(/unterminated url/)
  })

  // The build's own path: a Fontsource block becomes a fonts.css face, which the embedded sheet then reads.
  test.each([
    [`'Geist Variable'`, `"Geist Variable"`],
    [`'O\\'Brien'`, `"O'Brien"`],
    [`"O'Brien"`, `"O'Brien"`],
  ])("the Fontsource name %s reaches fonts.css and the embedded sheet as %s", (written, expected) => {
    const block = `@font-face {\n  font-family: ${written};\n  src: url(./files/a.woff2) format('woff2-variations');\n}`
    const fontsCss = `/*! banner */\n${renderFontFace(block, "a.woff2")}\n`
    expect(fontsCss).toContain(`font-family: ${expected};`)
    expect(fontsCss).toContain('url(./fonts/a.woff2) format("woff2-variations")')
    expect(renderEmbeddedSheet(parts(fontsCss))).toContain(`font-family: ${expected};`)
  })

  test("the build writes fonts.css's faces through that path", () => {
    const build = readFileSync(new URL("../packages/css/scripts/build.mjs", import.meta.url), "utf8")
    expect(build).toContain("faces.push(renderFontFace(block, file))")
  })
})
