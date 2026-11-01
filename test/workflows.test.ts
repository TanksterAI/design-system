// The workflows' safety rules, checked on the files themselves and, for the branch guards, by running
// the guard scripts: release runs only on main; the commit-back workflows (lockfiles, update-baselines)
// refuse main and the Version packages branch; the job that runs dependency code while versioning can
// only read; and every action and reusable workflow is pinned to a commit.
import { execFileSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

const DIR = path.resolve(import.meta.dirname, "../.github/workflows")
const read = (file: string) => readFileSync(path.join(DIR, file), "utf8")

/** The jobs of a workflow, by id, as text (this repository writes jobs at two spaces' indent). */
function jobs(text: string): Record<string, string> {
  const body = text.slice(text.indexOf("\njobs:\n") + 7)
  const out: Record<string, string> = {}
  const starts = [...body.matchAll(/^ {2}([\w-]+):\n/gm)]
  starts.forEach((m, i) => {
    out[m[1]] = body.slice(m.index, starts[i + 1]?.index ?? body.length)
  })
  return out
}

/** The steps of a job, in order, as text. */
function steps(job: string): string[] {
  return job.split(/\n(?= {6}- )/).slice(1)
}

/** A step's `run: |` script, dedented. */
function script(step: string): string {
  const lines = step.split("\n")
  const at = lines.findIndex((l) => /^\s+run: \|\s*$/.test(l))
  if (at < 0) throw new Error(`no run block in:\n${step}`)
  const block = lines.slice(at + 1).filter((l, i, all) => l.trim() !== "" || i < all.length - 1)
  const indent = Math.min(...block.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length))
  return block.map((l) => l.slice(indent)).join("\n")
}

/** Runs a guard script with the given environment; returns its exit code. */
function exitCode(code: string, env: Record<string, string>): number {
  try {
    execFileSync("bash", ["-euo", "pipefail", "-c", code], { env: { PATH: process.env.PATH ?? "", ...env }, stdio: "pipe" })
    return 0
  } catch (e) {
    return (e as { status: number }).status
  }
}

const GUARD = "Refuse main and the Version packages branch"

describe("release.yml", () => {
  const all = jobs(read("release.yml"))

  test("the plan job refuses any ref but main before anything else", () => {
    const [first] = steps(all.plan).filter((s) => !/actions\/checkout@/.test(s))
    expect(first).toContain("name: Only main releases")
    const guard = script(first)
    expect(exitCode(guard, { GITHUB_REF: "refs/heads/main" })).toBe(0)
    for (const ref of ["refs/heads/feat/x", "refs/heads/changeset-release/main", "refs/tags/@tanksterai/css@1.0.0"]) {
      expect(exitCode(guard, { GITHUB_REF: ref }), ref).toBe(1)
    }
  })

  test("every job that versions, publishes, tags or releases runs only on main", () => {
    for (const name of ["version", "version-pr", "gates", "publish"]) {
      expect(all[name], name).toMatch(/\n {4}if: [^\n]*github\.ref == 'refs\/heads\/main'/)
    }
  })

  test("the versioning job runs dependency code with read-only permissions; the job that writes runs none", () => {
    expect(all.version).toMatch(/permissions:\n {6}contents: read\n(?! {6}\w)/)
    expect(all.version).toContain("npm run version-packages")
    expect(all["version-pr"]).toMatch(/contents: write/)
    expect(all["version-pr"]).not.toMatch(/\bnpm\b|\bnpx\b|\bnode\b/)
  })

  test("the versioning job checks out the full history, which changeset version needs without credentials", () => {
    // In a shallow clone, changeset version runs `git fetch --deepen` to find the commits that added
    // the changesets, and the job keeps no credentials: the first release failed exactly so.
    const [checkout] = steps(all.version).filter((s) => /actions\/checkout@/.test(s))
    expect(checkout).toMatch(/\n {10}persist-credentials: false(\n|$)/)
    expect(checkout).toMatch(/\n {10}fetch-depth: 0(\n|$)/)
  })
})

describe("the commit-back workflows never push to main or the Version packages branch", () => {
  const cases: [string, string][] = [
    ["lockfiles.yml", "lockfile"],
    ["update-baselines.yml", "screenshots"],
    ["update-baselines.yml", "commit"],
  ]

  test.each(cases)("%s (%s) refuses them as its first step", (file, job) => {
    const [first] = steps(jobs(read(file))[job])
    expect(first, `${file} ${job}`).toContain(`name: ${GUARD}`)
    const guard = script(first)
    for (const branch of ["main", "changeset-release/main", "changeset-release/anything"]) {
      expect(exitCode(guard, { BRANCH: branch }), branch).toBe(1)
    }
    for (const branch of ["feat/packages-v1", "renovate/vitest", "maintain"]) {
      expect(exitCode(guard, { BRANCH: branch }), branch).toBe(0)
    }
  })
})

test("every action and reusable workflow is pinned to a full commit SHA", () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".yml"))
  expect(files.length).toBeGreaterThan(5)
  for (const file of files) {
    for (const [, ref] of read(file).matchAll(/^\s*(?:- )?uses: ([^\s#]+)/gm)) {
      expect(ref, `${file}: ${ref}`).toMatch(/@[0-9a-f]{40}$/)
    }
  }
})
