// The repository is public, and its licence is source-available, not open source: the code may be
// read, and used only for Tankster AI Ltd's own products; the names and marks are never licensed.
// Every package ships the same LICENSE and NOTICE, so a package installed alone says the same.
import { execFileSync } from "node:child_process"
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
    expect(licence).toMatch(/only to build, test or\s+operate products and\s+services of Tankster AI Ltd/)
    for (const name of ['"Tankster"', '"Tankster AI"', "the\n   Tankster mark and logos", '"Ember Glass"']) expect(licence).toContain(name)
    expect(licence).toContain("Nothing here is a trademark licence.")
    expect(licence).not.toMatch(/MIT License|Permission is hereby granted/)
  })

  test("defines what it covers, grants revocably, ends on breach, limits liability as far as the law allows, and names its law", () => {
    expect(licence).toMatch(/"the software" means the files in this repository and the packages built from\s+them/)
    expect(licence).toContain("to clone the repository to read it;")
    // GitHub's own viewing and forking rights are not this licence's to grant or revoke.
    expect(licence).toMatch(/Those rights come from GitHub's terms, not from this\s+licence, and nothing here limits them\./)
    expect(licence).toMatch(/to distribute it only as part of those products and\s+services/)
    expect(licence).toMatch(/The rights this licence grants in section 1 are non-exclusive/)
    expect(licence).toMatch(/2\. Not permitted\. Except as section 1 allows/)
    expect(licence).toMatch(/non-exclusive,\s+non-transferable and revocable/)
    expect(licence).toMatch(/They end at once, without notice, if you breach this licence/)
    expect(licence).toContain("To the extent the law allows:")
    expect(licence).toMatch(/governed by the law of England and Wales/)
    expect(licence).toMatch(/shown only\s+in Tankster AI Ltd's own products and services/)
    expect(licence).toContain("https://github.com/TanksterAI")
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
    // Tailwind's preflight and utilities are compiled into tankster.css; Lucide's icons are inlined in the recipes.
    // Each third-party licence is carried whole, exactly as the installed version ships it, so an
    // upgrade that changes it (a new Feather icon list, a new year) fails until NOTICE is updated.
    const indent = (text: string) => text.trimEnd().split("\n").map((l) => (l.trim() ? `  ${l}` : "")).join("\n")
    for (const pkgLicence of ["tailwindcss/LICENSE", "lucide-react/LICENSE"]) {
      expect(notice, pkgLicence).toContain(indent(read(`node_modules/${pkgLicence}`)))
    }
  })

  test("the compiled stylesheet keeps Tailwind's own banner, under ours, and ours says source-available", () => {
    const [ours, theirs] = read("packages/css/dist/tankster.css").split("\n", 2)
    expect(ours).toMatch(/^\/\*! @tanksterai\/css .* \| Source-available, see LICENSE\./)
    expect(ours).not.toMatch(/\bMIT\b/)
    expect(theirs).toMatch(/^\/\*! tailwindcss v\d+\.\d+\.\d+ \| MIT License \| https:\/\/tailwindcss\.com \*\//)
  })

  test("no file a package publishes says MIT, except NOTICE and Tailwind's own banner", () => {
    for (const p of PACKAGES) {
      const dir = path.join(ROOT, "packages", p)
      const [{ files }] = JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: dir, encoding: "utf8" })) as [{ files: { path: string }[] }]
      expect(files.length, p).toBeGreaterThan(2)
      for (const { path: f } of files) {
        if (f === "NOTICE" || /^dist\/fonts\/LICENSE-/.test(f)) continue
        // Binary files (the fonts) are not text, and could match by chance.
        if (/\.(woff2?|ttf|otf|png|ico|webp)$/.test(f)) continue
        // Tailwind's banner is allowed once, at the start of a line, in a stylesheet. A TypeScript module carries
        // the stylesheet inside a string literal (tankster.css.ts), where the banner sits wherever the literal puts it.
        const raw = readFileSync(path.join(dir, f), "utf8")
        const banner = /\/\*! tailwindcss v[\d.]+ \| MIT License \| https:\/\/tailwindcss\.com \*\//
        let text = raw
        if (f.endsWith(".ts")) {
          expect(raw.match(new RegExp(banner.source, "g"))?.length ?? 0, `${p}/${f}`).toBeLessThanOrEqual(1)
          text = raw.replace(new RegExp(banner.source), "")
        } else {
          expect(raw.match(new RegExp(banner.source, "g"))?.length ?? 0, `${p}/${f}`).toBeLessThanOrEqual(1)
          text = raw.replace(new RegExp(`^${banner.source}`, "m"), "")
        }
        expect(/\bMIT\b/.test(text), `${p}/${f}`).toBe(false)
      }
    }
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

  test("every job-level GitHub-hosted runner says hosted-only, as the organisation's runner lint requires", async () => {
    const { readdirSync } = await import("node:fs")
    const dir = path.join(ROOT, ".github/workflows")
    let seen = 0
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".yml"))) {
      // Every job-level runs-on, whatever it says, must be exactly ubuntu-latest with the marker: a
      // block scalar or an expression on the next line (vars.CI_RUNNER, an input) fails here.
      for (const line of readFileSync(path.join(dir, f), "utf8").split("\n").filter((l) => /^ {4}runs-on:/.test(l))) {
        seen++
        expect(line, f).toMatch(/^ {4}runs-on: ubuntu-latest # hosted-only: /)
      }
    }
    expect(seen).toBeGreaterThan(10)
  })

  test("every call to a shared workflow passes a GitHub-hosted runner, so none follows CI_RUNNER", async () => {
    const { readdirSync } = await import("node:fs")
    const dir = path.join(ROOT, ".github/workflows")
    let calls = 0
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".yml"))) {
      // One block per job: from a two-space job key to the next.
      for (const job of readFileSync(path.join(dir, f), "utf8").split(/\n(?= {2}[\w-]+:\n)/)) {
        if (!/\n {4}uses: TanksterAI\/\.github\//.test(job)) continue
        calls++
        expect(job, `${f}: ${job.split("\n")[0]}`).toMatch(/\n {4}with:\n(?: {6}[^\n]*\n)* {6}runs-on: ubuntu-latest\n/)
      }
    }
    expect(calls).toBe(6)
  })
})
