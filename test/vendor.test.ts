import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

import { afterEach, describe, expect, test } from "vitest"

import { SRC, contentHash, distributableFiles, parseVersion, unsafeToReplace, vendor } from "../scripts/vendor.mjs"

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

  test("replaces an untouched copy and leaves nothing behind", () => {
    const parent = tempDir()
    const dest = path.join(parent, "tankster-ui")
    vendor(dest)
    expect(() => vendor(dest)).not.toThrow()
    expect(readdirSync(parent)).toEqual(["tankster-ui"])
  })

  test("VERSION lists exactly the copied files", () => {
    const dest = path.join(tempDir(), "tankster-ui")
    const { files } = vendor(dest)
    const parsed = parseVersion(readFileSync(path.join(dest, "VERSION"), "utf8"))
    expect(parsed?.files).toEqual(files)
  })

  test("refuses to replace a copy that was edited, unless forced", () => {
    const dest = path.join(tempDir(), "tankster-ui")
    vendor(dest)
    writeFileSync(path.join(dest, "lib/utils.ts"), "// a product-side patch\n")
    expect(() => vendor(dest)).toThrow(/edited after it was vendored/)
    expect(readFileSync(path.join(dest, "lib/utils.ts"), "utf8")).toBe("// a product-side patch\n")
    vendor(dest, { force: true })
    expect(readFileSync(path.join(dest, "lib/utils.ts"), "utf8")).toBe(readFileSync(path.join(SRC, "lib/utils.ts"), "utf8"))
  })

  test("refuses to replace a copy with files it did not write, unless forced", () => {
    const dest = path.join(tempDir(), "tankster-ui")
    vendor(dest)
    writeFileSync(path.join(dest, "components/ui/local.tsx"), "export {}\n")
    expect(() => vendor(dest)).toThrow(/did not write/)
    expect(readFileSync(path.join(dest, "components/ui/local.tsx"), "utf8")).toBe("export {}\n")
    vendor(dest, { force: true })
    expect(() => readFileSync(path.join(dest, "components/ui/local.tsx"))).toThrow()
  })

  test("never overwrites a folder that is not a vendored copy, even with --force", () => {
    const dest = path.join(tempDir(), "product")
    mkdirSync(path.join(dest, "src"), { recursive: true })
    writeFileSync(path.join(dest, "src/main.ts"), "precious\n")
    expect(() => vendor(dest)).toThrow(/not a vendored copy/)
    expect(() => vendor(dest, { force: true })).toThrow(/not a vendored copy/)
    expect(readFileSync(path.join(dest, "src/main.ts"), "utf8")).toBe("precious\n")
  })

  test("a copy converted to CRLF line endings still counts as untouched", () => {
    const dest = path.join(tempDir(), "tankster-ui")
    vendor(dest)
    const file = path.join(dest, "lib/utils.ts")
    writeFileSync(file, readFileSync(file, "utf8").replace(/\n/g, "\r\n"))
    expect(unsafeToReplace(dest)).toBeNull()
  })

  test("does not follow symbolic links while checking a copy", () => {
    const dest = path.join(tempDir(), "tankster-ui")
    vendor(dest)
    symlinkSync(dest, path.join(dest, "loop"))
    expect(unsafeToReplace(dest)?.kind).toBe("changed")
  })

  test("fills an empty folder", () => {
    const dest = path.join(tempDir(), "empty")
    mkdirSync(dest)
    expect(unsafeToReplace(dest)).toBeNull()
    vendor(dest)
    expect(readFileSync(path.join(dest, "index.ts"), "utf8")).toContain("export")
  })

  test("refuses to vendor into this repository or a folder containing it", () => {
    expect(() => vendor(path.resolve(import.meta.dirname, "../src/copy"))).toThrow(/this repository/)
    expect(() => vendor(path.resolve(import.meta.dirname, "../.."))).toThrow(/this repository/)
  })
})
