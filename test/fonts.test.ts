// The build's font step (packages/css/scripts/fonts.mjs), run on stand-in Fontsource packages and judged by the
// files it writes, and then against the real build's fonts.css.
import { createRequire } from "node:module"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

import { afterEach, beforeEach, describe, expect, test } from "vitest"

import { renderEmbeddedSheet } from "../packages/css/scripts/embed-sheet.mjs"
import { writeFonts } from "../packages/css/scripts/fonts.mjs"

const ROOT = path.resolve(import.meta.dirname, "..")
const BANNER = "/*! banner's own apostrophe */\n"

let tmp = ""
beforeEach(() => {
  tmp = mkdtempSync(path.join(tmpdir(), "fonts-"))
  mkdirSync(path.join(tmp, "dist/fonts"), { recursive: true })
  mkdirSync(path.join(tmp, "pkg/files"), { recursive: true })
  writeFileSync(path.join(tmp, "pkg/files/a-latin-wght-normal.woff2"), "wOF2")
  writeFileSync(path.join(tmp, "pkg/LICENSE"), "licence")
})
afterEach(() => rmSync(tmp, { recursive: true, force: true }))

const build = (family: string) => {
  writeFileSync(
    path.join(tmp, "pkg/index.css"),
    `@font-face {\n  font-family: ${family};\n  font-display: swap;\n  src: url(./files/a-latin-wght-normal.woff2) format('woff2-variations');\n}\n`,
  )
  return writeFonts({
    packages: [{ name: "@fontsource/stand-in", label: "StandIn", dir: path.join(tmp, "pkg") }],
    dist: path.join(tmp, "dist"),
    banner: BANNER,
  })
}
const written = (file: string) => readFileSync(path.join(tmp, "dist", file), "utf8")

describe("the build's font step", () => {
  test.each([
    [`'Geist Variable'`, `"Geist Variable"`],
    [`'O\\'Brien'`, `"O'Brien"`],
    [`"O'Brien"`, `"O'Brien"`],
  ])("the Fontsource name %s is written to fonts.css and the embedded sheet as %s", (family, expected) => {
    const { faces, preload } = build(family)
    const fontsCss = written("fonts.css")
    expect(fontsCss).toBe(
      `${BANNER}@font-face {\n  font-family: ${expected};\n  font-display: swap;\n  src: url(./fonts/a-latin-wght-normal.woff2) format("woff2-variations");\n}\n`,
    )
    expect(faces).toHaveLength(1)
    expect(preload).toEqual(["fonts/a-latin-wght-normal.woff2"])
    expect(written("fonts/a-latin-wght-normal.woff2")).toBe("wOF2")
    expect(written("fonts/LICENSE-StandIn.txt")).toBe("licence")
    const sheet = renderEmbeddedSheet({ css: "", fontsCss, woff2: () => Buffer.from("wOF2"), licence: () => "l" })
    expect(sheet).toContain(`font-family: ${expected};`)
  })

  test.each([
    [`'open`, "string"],
    [`x /* open`, "comment"],
  ])("a parse error names the Fontsource file it is in: %s", (family, what) => {
    expect(() => build(family)).toThrow(`@fontsource/stand-in/index.css has an unterminated ${what}`)
  })

  test("the built fonts.css is this step's output, unchanged by the rest of the build", () => {
    const require = createRequire(path.join(ROOT, "packages/css/package.json"))
    const real = [
      ["@fontsource-variable/geist", "Geist"],
      ["@fontsource-variable/geist-mono", "GeistMono"],
    ].map(([name = "", label = ""]) => ({ name, label, dir: path.dirname(require.resolve(`${name}/package.json`)) }))
    const built = readFileSync(path.join(ROOT, "packages/css/dist/fonts.css"), "utf8")
    writeFonts({ packages: real, dist: path.join(tmp, "dist"), banner: built.slice(0, built.indexOf("\n") + 1) })
    expect(written("fonts.css")).toBe(built)
  })
})
