// Every `overrides` entry in package.json is explained in the README's "Dependency overrides" table,
// with what has to happen before it can go and a review date that has not passed. package.json cannot
// hold comments, so without this an override forces its version on the whole tree for ever.
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

const ROOT = path.resolve(import.meta.dirname, "..")
const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"))
const readme = readFileSync(path.join(ROOT, "README.md"), "utf8")

type Row = { name: string; version: string; why: string; added: string; removeWhen: string; reviewBy: string }

/** The rows of the README's "Dependency overrides" table. */
function overrideRows(markdown: string): Row[] {
  const section = markdown.split(/^## Dependency overrides\n/m)[1]?.split(/^## /m)[0]
  if (!section) throw new Error('README.md has no "## Dependency overrides" section')
  return section
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) => {
      const cells = line.split(" | ").map((c) => c.replace(/^\| |\s*\|$/g, "").trim())
      const [, name = "", version = ""] = /^`([^`]+)` → `([^`]+)`$/.exec(cells[0]) ?? []
      return { name, version, why: cells[1], added: cells[2], removeWhen: cells[3], reviewBy: cells[4] }
    })
}

/** Problems with the table against the overrides, as of a day (YYYY-MM-DD). */
function overrideProblems(overrides: Record<string, string>, rows: Row[], today: string): string[] {
  const problems: string[] = []
  for (const [name, version] of Object.entries(overrides)) {
    const row = rows.find((r) => r.name === name)
    if (!row) {
      problems.push(`${name}: not in the README's Dependency overrides table`)
      continue
    }
    if (row.version !== version) problems.push(`${name}: the table says ${row.version}, package.json says ${version}`)
    if (!row.why || !row.removeWhen) problems.push(`${name}: says neither why nor when to remove it`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.added ?? "")) problems.push(`${name}: no date added`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.reviewBy ?? "")) problems.push(`${name}: no review date`)
    else if (row.reviewBy < today) problems.push(`${name}: review date ${row.reviewBy} has passed; remove the override or re-check it and set a new date`)
  }
  for (const row of rows) if (!(row.name in overrides)) problems.push(`${row.name || "a row"}: in the table but not an override in package.json`)
  return problems
}

describe("dependency overrides", () => {
  test("each one is explained in the README, with a removal condition and a review date not yet passed", () => {
    const today = new Date().toISOString().slice(0, 10)
    expect(overrideProblems(pkg.overrides ?? {}, overrideRows(readme), today)).toEqual([])
  })

  test("the check catches an unexplained, stale or changed override", () => {
    const rows = overrideRows(readme)
    expect(rows.length).toBeGreaterThan(0)
    expect(overrideProblems({ ...pkg.overrides, "left-pad": "1.3.0" }, rows, "2026-11-01")).toEqual([
      "left-pad: not in the README's Dependency overrides table",
    ])
    expect(overrideProblems(pkg.overrides, rows, "2099-01-01")[0]).toMatch(/review date .* has passed/)
    expect(overrideProblems({ ...pkg.overrides, glob: "14.0.8" }, rows, "2026-11-01")[0]).toMatch(/the table says 14\.0\.7, package\.json says 14\.0\.8/)
    expect(overrideProblems({}, rows, "2026-11-01")).toEqual([
      "glob: in the table but not an override in package.json",
      "ws: in the table but not an override in package.json",
      "semver@^6.0.0: in the table but not an override in package.json",
      "semver@^7.0.0: in the table but not an override in package.json",
    ])
  })
})
