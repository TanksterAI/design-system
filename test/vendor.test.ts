import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

import { afterEach, describe, expect, test } from "vitest"

import { contentHash, distributableFiles, vendor } from "../scripts/vendor.mjs"

const temps: string[] = []
function tempDir() {
  const dir = mkdtempSync(path.join(tmpdir(), "tankster-ui-"))
  temps.push(dir)
  return dir
}
afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe("vendor", () => {
  test("ships library sources only", () => {
    const files = distributableFiles()
    expect(files).toContain("index.ts")
    expect(files).toContain("styles/globals.css")
    expect(files).toContain("styles/tokens.css")
    expect(files).toContain("lib/utils.ts")
    expect(files.some((f) => f.includes(".stories."))).toBe(false)
    expect(files.some((f) => f.endsWith(".mdx"))).toBe(false)
  })

  test("every import in the copy resolves inside the copy or to a declared dependency", () => {
    const dest = path.join(tempDir(), "tankster-ui")
    const { files } = vendor(dest)
    const pkg = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../package.json"), "utf8"))
    const deps = new Set(Object.keys(pkg.dependencies))
    const copied = new Set(files)

    for (const file of files.filter((f) => /\.tsx?$/.test(f))) {
      const code = readFileSync(path.join(dest, file), "utf8")
      for (const [, spec] of code.matchAll(/from\s+"([^"]+)"/g)) {
        if (spec.startsWith(".")) {
          const base = path.posix.join(path.posix.dirname(file), spec)
          const found = [".ts", ".tsx", "/index.ts"].some((ext) => copied.has(base + ext))
          expect(found, `${file} imports ${spec}, which was not vendored`).toBe(true)
        } else {
          const name = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]
          expect(deps.has(name), `${file} imports ${spec}, which is not a runtime dependency`).toBe(true)
        }
      }
    }
    for (const [, spec] of readFileSync(path.join(dest, "styles/fonts.css"), "utf8").matchAll(/@import\s+"([^"]+)"/g)) {
      expect(deps.has(spec), `fonts.css imports ${spec}, which is not a runtime dependency`).toBe(true)
    }
  })

  test("VERSION pins the package version and the content hash", () => {
    const dest = path.join(tempDir(), "tankster-ui")
    const { files, hash } = vendor(dest)
    const version = readFileSync(path.join(dest, "VERSION"), "utf8")
    expect(version).toMatch(/^@tanksterai\/ui@\d+\.\d+\.\d+\nsha256 [0-9a-f]{64}\n/)
    expect(version).toContain(hash)
    expect(contentHash(files, dest)).toBe(hash)
  })

  test("replaces an earlier copy, dropping files that no longer exist", () => {
    const dest = path.join(tempDir(), "tankster-ui")
    vendor(dest)
    writeFileSync(path.join(dest, "components/ui/removed.tsx"), "export {}\n")
    vendor(dest)
    expect(() => readFileSync(path.join(dest, "components/ui/removed.tsx"))).toThrow()
  })

  test("refuses to overwrite a folder that is not a vendored copy", () => {
    const dest = path.join(tempDir(), "product")
    mkdirSync(dest)
    writeFileSync(path.join(dest, "main.ts"), "precious\n")
    expect(() => vendor(dest)).toThrow(/not a vendored copy/)
    expect(readFileSync(path.join(dest, "main.ts"), "utf8")).toBe("precious\n")
  })

  test("refuses to vendor into this repository", () => {
    expect(() => vendor(path.resolve(import.meta.dirname, "../src/copy"))).toThrow(/this repository/)
  })
})
