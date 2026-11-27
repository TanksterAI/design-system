// The repository is public, and its licence is source-available, not open source: the code may be
// read, and used only for Tankster AI Ltd's own products; the names and marks are never licensed.
// Every package ships the same LICENSE and NOTICE, so a package installed alone says the same.
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

const ROOT = path.resolve(import.meta.dirname, "..")
const PACKAGES = ["tokens", "css", "react"]
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8")
const pkg = (p: string) => JSON.parse(read(p)) as { license?: string; files?: string[] }

describe("the licence", () => {
  const licence = read("LICENSE")

  test("is source-available, keeps every right not granted, and licenses no name or mark", () => {
    expect(licence).toMatch(/^Tankster AI Source-Available Licence\n/)
    expect(licence).toContain("All rights reserved.")
    expect(licence).toContain("It is not open source.")
    expect(licence).toMatch(/only to build, test or operate products and services of\s+Tankster AI Ltd/)
    for (const name of ['"Tankster"', '"Tankster AI"', "the\n   Tankster mark and logos", '"Ember Glass"']) expect(licence).toContain(name)
    expect(licence).toContain("Nothing here is a trademark licence.")
    expect(licence).not.toMatch(/MIT License|Permission is hereby granted/)
  })

  test("is the same file in every package, beside the same NOTICE, and both are published", () => {
    const notice = read("NOTICE")
    for (const p of PACKAGES) {
      expect(read(`packages/${p}/LICENSE`), p).toBe(licence)
      expect(read(`packages/${p}/NOTICE`), p).toBe(notice)
      const manifest = pkg(`packages/${p}/package.json`)
      expect(manifest.license, p).toBe("SEE LICENSE IN LICENSE")
      expect(manifest.files, p).toEqual(expect.arrayContaining(["LICENSE", "NOTICE"]))
    }
    expect(pkg("package.json").license).toBe("SEE LICENSE IN LICENSE")
  })

  test("keeps the notices the third-party material requires", () => {
    const notice = read("NOTICE")
    expect(notice).toContain("Copyright (c) 2023 shadcn")
    expect(notice).toContain("The above copyright notice and this permission notice shall be included")
    expect(notice).toContain("SIL Open Font License 1.1")
    // The font licences themselves ship beside the fonts.
    for (const f of ["LICENSE-Geist.txt", "LICENSE-GeistMono.txt"]) expect(read(`packages/css/dist/fonts/${f}`)).toMatch(/SIL OPEN FONT LICENSE/i)
  })
})

describe("the runners", () => {
  test("every job asks for GitHub-hosted runners: free for a public repository, and the fallback never serves one", async () => {
    const { readdirSync } = await import("node:fs")
    const dir = path.join(ROOT, ".github/workflows")
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".yml"))) {
      const text = readFileSync(path.join(dir, f), "utf8")
      expect(text, f).not.toMatch(/runs-on:\s*\$\{\{\s*vars\.CI_RUNNER/)
    }
    for (const f of ["security.yml", "workflows-lint.yml"]) {
      expect(readFileSync(path.join(dir, f), "utf8"), f).toMatch(/\n {6}runs-on: ubuntu-latest\n/)
    }
  })
})
