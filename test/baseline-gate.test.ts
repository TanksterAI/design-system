// The baseline review gate (scripts/baseline-gate.mjs) and the two scripts a reviewer runs, in real
// repositories: changed screenshots fail without a record of exactly those pictures, and every way of
// finding the base fails closed.
import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

import { describe, expect, test } from "vitest"

import { decodePng, diffPng, encodePng } from "../scripts/baseline-images.mjs"

const SCRIPTS = path.resolve(import.meta.dirname, "../scripts")
const SHOTS = "test/browser/__screenshots__"
const REVIEWS = "test/visual-reviews"

/** A picture of 2x2 pixels of one grey. */
const picture = (grey: number) => encodePng({ width: 2, height: 2, rgba: Buffer.from(Array.from({ length: 4 }, () => [grey, grey, grey, 255]).flat()) })

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8", stdio: "pipe" }).trim()

function write(cwd: string, file: string, content: string | Buffer) {
  mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true })
  writeFileSync(path.join(cwd, file), content)
}

function commit(cwd: string, message = "change") {
  git(cwd, "add", "-A")
  git(cwd, "commit", "-q", "--allow-empty", "-m", message)
  return git(cwd, "rev-parse", "HEAD")
}

/** A clone on branch `feat/x`, off a main that has two baselines. */
function repo() {
  const root = mkdtempSync(path.join(tmpdir(), "baselines-"))
  const cwd = path.join(root, "work")
  git(root, "init", "-q", "--bare", "-b", "main", "origin.git")
  git(root, "clone", "-q", "origin.git", "work")
  git(cwd, "checkout", "-q", "-b", "main")
  write(cwd, `${SHOTS}/a.png`, picture(10))
  write(cwd, `${SHOTS}/b.png`, picture(20))
  const main = commit(cwd, "start")
  git(cwd, "push", "-q", "origin", "main")
  git(cwd, "checkout", "-q", "-b", "feat/x")
  return { root, cwd, main }
}

const script = (cwd: string, name: string, args: string[] = [], env: Record<string, string> = {}) => {
  const r = spawnSync(process.execPath, [path.join(SCRIPTS, name), ...args], { cwd, encoding: "utf8", env: { PATH: process.env.PATH ?? "", HOME: cwd, ...env } })
  return { code: r.status, out: `${r.stdout}${r.stderr}` }
}

const PR = { GITHUB_EVENT_NAME: "pull_request", BASE_REF: "main", DEFAULT_BRANCH: "main" }
const gate = (cwd: string, env: Record<string, string> = PR) => script(cwd, "baseline-gate.mjs", [], env)
/** As the reviewer does: the pictures first, then the record of that comparison. */
function review(cwd: string) {
  const out = mkdtempSync(path.join(tmpdir(), "pictures-"))
  const images = script(cwd, "baseline-images.mjs", ["--out", out])
  if (images.code !== 0) return images
  return script(cwd, "baseline-record.mjs", ["--pictures", out, "--reviewer", "reviewer-agent", "--finding", "the grey is darker, as intended"])
}
const records = (cwd: string) => (existsSync(path.join(cwd, REVIEWS)) ? readdirSync(path.join(cwd, REVIEWS)) : [])
const blob = (cwd: string, file: string) => git(cwd, "rev-parse", `HEAD:${file}`)

/** A branch that changes a.png, deletes b.png and adds c.png, committed. */
function changed() {
  const r = repo()
  write(r.cwd, `${SHOTS}/a.png`, picture(11))
  rmSync(path.join(r.cwd, SHOTS, "b.png"))
  write(r.cwd, `${SHOTS}/c.png`, picture(30))
  commit(r.cwd)
  return r
}

function record(cwd: string, changes: Record<string, string>, file = "r.json", over: Record<string, unknown> = {}) {
  write(cwd, `${REVIEWS}/${file}`, JSON.stringify({ reviewer: "reviewer-agent", date: "2026-12-21", finding: "fine", changes, ...over }))
  commit(cwd, "review")
}

const was = (cwd: string, file: string) => git(cwd, "rev-parse", `origin/main:${file}`)
const all = (cwd: string) => ({
  [`${SHOTS}/a.png`]: `${was(cwd, `${SHOTS}/a.png`)}..${blob(cwd, `${SHOTS}/a.png`)}`,
  [`${SHOTS}/b.png`]: `${was(cwd, `${SHOTS}/b.png`)}..deleted`,
  [`${SHOTS}/c.png`]: `added..${blob(cwd, `${SHOTS}/c.png`)}`,
})

// Each test starts several git and node processes.
describe("the baseline review gate", { timeout: 60_000 }, () => {
  test("passes a branch that changes no baseline", () => {
    const { cwd } = repo()
    write(cwd, "README.md", "words")
    commit(cwd)
    const r = gate(cwd)
    expect(r.code, r.out).toBe(0)
    expect(r.out).toContain("No visual baselines changed")
  })

  test("fails changed, added and deleted baselines without a record", () => {
    const { cwd } = changed()
    const r = gate(cwd)
    expect(r.code).toBe(1)
    for (const file of ["a", "b", "c"]) expect(r.out).toContain(`not reviewed: ${SHOTS}/${file}.png`)
  })

  test("passes a record that names exactly the changes", () => {
    const { cwd } = changed()
    record(cwd, all(cwd))
    const r = gate(cwd)
    expect(r.code, r.out).toBe(0)
  })

  test("fails a partial record", () => {
    const { cwd } = changed()
    const { [`${SHOTS}/b.png`]: _, ...rest } = all(cwd)
    record(cwd, rest)
    const r = gate(cwd)
    expect(r.code).toBe(1)
    expect(r.out).toContain(`not reviewed: ${SHOTS}/b.png`)
    expect(r.out).not.toContain(`not reviewed: ${SHOTS}/a.png`)
  })

  test("fails a stale record: a baseline changed after it was reviewed", () => {
    const { cwd } = changed()
    record(cwd, all(cwd))
    write(cwd, `${SHOTS}/a.png`, picture(12))
    commit(cwd)
    const r = gate(cwd)
    expect(r.code).toBe(1)
    expect(r.out).toContain("is stale")
    expect(r.out).toContain(`not reviewed: ${SHOTS}/a.png`)
  })

  test("fails a record that also names a picture the diff does not change", () => {
    const { cwd } = changed()
    record(cwd, { ...all(cwd), [`${SHOTS}/d.png`]: `added..deleted` })
    expect(gate(cwd).code).toBe(1)
  })

  test("does not count a record that was already on the base, even rewritten", () => {
    const { cwd } = repo()
    record(cwd, {}, "earlier.json")
    git(cwd, "push", "-q", "origin", "HEAD:main")
    git(cwd, "fetch", "-q")
    write(cwd, `${SHOTS}/a.png`, picture(11))
    commit(cwd)
    record(cwd, { [`${SHOTS}/a.png`]: `${was(cwd, `${SHOTS}/a.png`)}..${blob(cwd, `${SHOTS}/a.png`)}` }, "earlier.json")
    const r = gate(cwd)
    expect(r.code).toBe(1)
    expect(r.out).toContain(`not reviewed: ${SHOTS}/a.png`)
  })

  test.each([
    ["no reviewer", { reviewer: "" }],
    ["no date", { date: "today" }],
    ["a finding of two lines", { finding: "one\ntwo" }],
    ["no changes", { changes: null }],
  ])("fails a record with %s", (_, over) => {
    const { cwd } = changed()
    record(cwd, all(cwd), "r.json", over)
    const r = gate(cwd)
    expect(r.code).toBe(1)
    expect(r.out).toContain("not a valid review record")
  })

  test("reads committed records only", () => {
    const { cwd } = changed()
    write(cwd, `${REVIEWS}/r.json`, JSON.stringify({ reviewer: "r", date: "2026-12-21", finding: "f", changes: all(cwd) }))
    expect(gate(cwd).code).toBe(1)
  })

  test("fails a baseline that is not a regular file, record or not", () => {
    const { cwd } = repo()
    rmSync(path.join(cwd, SHOTS, "a.png"))
    symlinkSync("b.png", path.join(cwd, SHOTS, "a.png"))
    commit(cwd)
    record(cwd, { [`${SHOTS}/a.png`]: `${was(cwd, `${SHOTS}/a.png`)}..${blob(cwd, `${SHOTS}/a.png`)}` })
    const r = gate(cwd)
    expect(r.code).toBe(1)
    expect(r.out).toContain("is not a regular file")
  })

  test("finds the base for a push, a dispatched branch and a dispatched default branch", () => {
    const { cwd, main } = changed()
    const dispatch = { GITHUB_EVENT_NAME: "workflow_dispatch", DEFAULT_BRANCH: "main" }
    for (const env of <Record<string, string>[]>[
      { GITHUB_EVENT_NAME: "push", BEFORE: main },
      { ...dispatch, GITHUB_REF: "refs/heads/feat/x" },
      // As if the branch were main: compared with the commit before, never with itself.
      { ...dispatch, GITHUB_REF: "refs/heads/main" },
    ]) {
      const r = gate(cwd, env)
      expect(r.code, r.out).toBe(1)
      expect(r.out).toContain(`not reviewed: ${SHOTS}/a.png`)
    }
    record(cwd, all(cwd))
    for (const env of <Record<string, string>[]>[{ GITHUB_EVENT_NAME: "push", BEFORE: main }, { ...dispatch, GITHUB_REF: "refs/heads/feat/x" }]) {
      const r = gate(cwd, env)
      expect(r.code, r.out).toBe(0)
    }
  })

  test.each<[string, Record<string, string>]>([
    ["no event", {}],
    ["an event it does not know", { GITHUB_EVENT_NAME: "schedule" }],
    ["a pull request without the default branch", { GITHUB_EVENT_NAME: "pull_request" }],
    ["a default branch that is not fetched", { GITHUB_EVENT_NAME: "pull_request", DEFAULT_BRANCH: "gone" }],
    ["a push of a new branch", { GITHUB_EVENT_NAME: "push", BEFORE: "0".repeat(40) }],
    ["a dispatch without the default branch", { GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/feat/x" }],
  ])("fails closed on %s", (_, env) => {
    const { cwd } = repo()
    const r = gate(cwd, env)
    expect(r.code).toBe(1)
    expect(r.out).toContain("could not run")
  })

  test("fails closed on a shallow checkout", () => {
    const { root, cwd } = repo()
    write(cwd, "README.md", "words")
    commit(cwd)
    git(cwd, "push", "-q", "origin", "feat/x")
    git(root, "clone", "-q", "--depth=1", "--no-single-branch", "-b", "feat/x", `file://${path.join(root, "origin.git")}`, "shallow")
    const r = gate(path.join(root, "shallow"))
    expect(r.code).toBe(1)
    expect(r.out).toContain("shallow")
  })
})

/** Makes HEAD what main holds, as a merged pull request leaves it; stays on the branch it was on. */
function land(cwd: string) {
  git(cwd, "push", "-q", "origin", "HEAD:main")
  git(cwd, "fetch", "-q")
}

/** Records and commits, with the reviewer's script. */
function approve(cwd: string) {
  const r = review(cwd)
  expect(r.code, r.out).toBe(0)
  commit(cwd, "review")
}

describe("pictures nobody compared do not pass", { timeout: 60_000 }, () => {
  test("a stacked pull request is compared with the default branch, so retargeting it changes nothing", () => {
    const { cwd } = repo()
    write(cwd, `${SHOTS}/a.png`, picture(11))
    commit(cwd)
    git(cwd, "push", "-q", "origin", "HEAD:parent")
    git(cwd, "checkout", "-q", "-b", "child")
    write(cwd, "README.md", "words")
    commit(cwd)
    const stacked = { ...PR, BASE_REF: "parent" }
    expect(gate(cwd, stacked).code).toBe(1)
    // An honest stack: the parent's review is part of the child's diff.
    git(cwd, "checkout", "-q", "feat/x")
    approve(cwd)
    git(cwd, "push", "-q", "origin", "HEAD:parent")
    git(cwd, "checkout", "-q", "child")
    git(cwd, "merge", "-q", "--no-edit", "feat/x")
    const r = gate(cwd, stacked)
    expect(r.code, r.out).toBe(0)
  })

  test.each([
    ["changed", (cwd: string) => write(cwd, `${SHOTS}/a.png`, picture(12))],
    ["deleted", (cwd: string) => rmSync(path.join(cwd, SHOTS, "a.png"))],
  ])("a record no longer holds when the picture being replaced changes (%s)", (_, mine) => {
    const { cwd } = repo()
    mine(cwd)
    commit(cwd)
    approve(cwd)
    expect(gate(cwd).code).toBe(0)
    git(cwd, "checkout", "-q", "-b", "other", "origin/main")
    write(cwd, `${SHOTS}/a.png`, picture(11))
    commit(cwd)
    land(cwd)
    git(cwd, "checkout", "-q", "feat/x")
    // Merge main and keep this branch's side.
    git(cwd, "merge", "-q", "--no-commit", "-s", "ours", "origin/main")
    commit(cwd, "merge main")
    const r = gate(cwd)
    expect(r.code, r.out).toBe(1)
    expect(r.out).toContain(`not reviewed: ${SHOTS}/a.png`)
  })

  test("a record from the history does not count again under another name", () => {
    const { cwd } = repo()
    write(cwd, `${SHOTS}/a.png`, picture(11))
    commit(cwd)
    approve(cwd)
    land(cwd)
    write(cwd, `${SHOTS}/a.png`, picture(10))
    commit(cwd, "revert the picture")
    land(cwd)
    write(cwd, `${SHOTS}/a.png`, picture(11))
    const [old] = records(cwd)
    git(cwd, "mv", `${REVIEWS}/${old}`, `${REVIEWS}/again.json`)
    commit(cwd)
    const r = gate(cwd)
    expect(r.code, r.out).toBe(1)
    expect(r.out).toContain("copy of an earlier record")
  })

  test("recording the same change again on a reused branch adds a new record", () => {
    const { cwd } = repo()
    rmSync(path.join(cwd, SHOTS, "a.png"))
    commit(cwd)
    approve(cwd)
    land(cwd)
    write(cwd, `${SHOTS}/a.png`, picture(10))
    commit(cwd, "bring it back")
    land(cwd)
    rmSync(path.join(cwd, SHOTS, "a.png"))
    commit(cwd)
    approve(cwd)
    const r = gate(cwd)
    expect(r.code, r.out).toBe(0)
    expect(records(cwd)).toHaveLength(2)
  })

  test("pictures of the same name in two directories are all shown", () => {
    const { root, cwd } = repo()
    write(cwd, `${SHOTS}/v/a.png`, picture(30))
    write(cwd, `${SHOTS}/z/a.png`, picture(40))
    commit(cwd)
    const out = path.join(root, "pictures")
    const r = script(cwd, "baseline-images.mjs", ["--out", out])
    expect(r.code, r.out).toBe(0)
    expect(readFileSync(path.join(out, "v/a.new.png"))).toEqual(picture(30))
    expect(readFileSync(path.join(out, "z/a.new.png"))).toEqual(picture(40))
  })

  test("a file name or a record cannot write a workflow command into the log", () => {
    const { cwd } = repo()
    write(cwd, `${SHOTS}/x\n::notice::name ##[error]old.png`, picture(30))
    commit(cwd)
    record(cwd, { "y\n::notice::key": "deleted" })
    const r = gate(cwd)
    expect(r.code).toBe(1)
    expect(r.out).not.toMatch(/^::notice/m)
    expect(r.out).not.toContain("##[")
  })
})

describe("a record says what was looked at, and nothing else is lost", { timeout: 60_000 }, () => {
  test("a reformatted copy of an earlier record does not count either", () => {
    const { cwd } = repo()
    write(cwd, `${SHOTS}/a.png`, picture(11))
    commit(cwd)
    approve(cwd)
    land(cwd)
    write(cwd, `${SHOTS}/a.png`, picture(10))
    commit(cwd, "revert the picture")
    land(cwd)
    write(cwd, `${SHOTS}/a.png`, picture(11))
    const [old] = records(cwd)
    const { changes, finding, ...rest } = JSON.parse(readFileSync(path.join(cwd, REVIEWS, old), "utf8"))
    rmSync(path.join(cwd, REVIEWS, old))
    write(cwd, `${REVIEWS}/again.json`, JSON.stringify({ finding, changes, ...rest, extra: true }))
    commit(cwd)
    const r = gate(cwd)
    expect(r.code, r.out).toBe(1)
    expect(r.out).toContain("copy of an earlier record")
  })

  test("the record is refused when the pictures changed after they were compared", () => {
    const { root, cwd } = changed()
    const out = path.join(root, "seen")
    expect(script(cwd, "baseline-images.mjs", ["--out", out]).code).toBe(0)
    write(cwd, `${SHOTS}/a.png`, picture(12))
    commit(cwd)
    const r = script(cwd, "baseline-record.mjs", ["--pictures", out, "--reviewer", "r", "--finding", "f"])
    expect(r.code).not.toBe(0)
    expect(r.out).toContain("changed since")
    expect(records(cwd)).toEqual([])
  })

  test("the pictures are compared only on a branch that holds the base, as CI compares the merged result", () => {
    const { root, cwd } = changed()
    git(cwd, "checkout", "-q", "-b", "other", "origin/main")
    write(cwd, "README.md", "words")
    commit(cwd)
    land(cwd)
    git(cwd, "checkout", "-q", "feat/x")
    const r = script(cwd, "baseline-images.mjs", ["--out", path.join(root, "seen")])
    expect(r.code).not.toBe(0)
    expect(r.out).toContain("merge origin/main")
  })

  test("an uncommitted file among the records stops the record script, which would have to remove or commit it", () => {
    const { cwd } = changed()
    write(cwd, `${REVIEWS}/draft.json`, "a draft")
    const r = review(cwd)
    expect(r.code).not.toBe(0)
    expect(r.out).toContain("draft.json")
    expect(readFileSync(path.join(cwd, REVIEWS, "draft.json"), "utf8")).toBe("a draft")
  })

  test("a pixel in neither picture is not counted as changed", () => {
    const grey = (width: number, height: number) => encodePng({ width, height, rgba: Buffer.alloc(width * height * 4, 10) })
    expect(diffPng(grey(3, 2), grey(2, 3)).changed).toBe(4)
  })
})

describe("the reviewer's scripts", { timeout: 60_000 }, () => {
  test("write a record the gate accepts, and replace it when the pictures change", () => {
    const { cwd } = changed()
    const first = review(cwd)
    expect(first.code, first.out).toBe(0)
    commit(cwd, "review")
    expect(gate(cwd).code).toBe(0)
    const [name] = records(cwd)
    expect(JSON.parse(readFileSync(path.join(cwd, REVIEWS, name), "utf8"))).toMatchObject({ reviewer: "reviewer-agent", changes: all(cwd) })
    write(cwd, `${SHOTS}/a.png`, picture(12))
    commit(cwd)
    expect(gate(cwd).code).toBe(1)
    expect(review(cwd).code).toBe(0)
    commit(cwd, "review again")
    expect(records(cwd)).toHaveLength(1)
    expect(records(cwd)).not.toContain(name)
    const r = gate(cwd)
    expect(r.code, r.out).toBe(0)
  })

  test("refuse to record pictures that are not committed, or without a reviewer and finding", () => {
    const { cwd } = changed()
    expect(script(cwd, "baseline-record.mjs").code).not.toBe(0)
    write(cwd, `${SHOTS}/a.png`, picture(13))
    const r = review(cwd)
    expect(r.code).not.toBe(0)
    expect(r.out).toContain("uncommitted")
    expect(records(cwd)).toEqual([])
  })

  test("write old, new and diff pictures of every change", () => {
    const { root, cwd } = changed()
    const out = path.join(root, "pictures")
    const r = script(cwd, "baseline-images.mjs", ["--out", out])
    expect(r.code, r.out).toBe(0)
    expect(readdirSync(out).sort()).toEqual(["a.diff.png", "a.new.png", "a.old.png", "b.old.png", "c.new.png", "comparison.json", "index.md"])
    expect(readFileSync(path.join(out, "a.old.png"))).toEqual(picture(10))
    expect(readFileSync(path.join(out, "a.new.png"))).toEqual(picture(11))
    expect(readFileSync(path.join(out, "index.md"), "utf8")).toContain("a: changed: 4 pixel(s), 2x2 to 2x2")
    // A second run would mix with the first one's pictures.
    expect(script(cwd, "baseline-images.mjs", ["--out", out]).code).not.toBe(0)
  })

  test("mark in magenta what differs, a change of size included", () => {
    const wide = encodePng({ width: 3, height: 2, rgba: Buffer.alloc(24, 10).fill(255, 3, 4) })
    const { png, changed: count } = diffPng(picture(10), wide)
    const { width, rgba } = decodePng(png)
    expect(width).toBe(3)
    expect(count).toBeGreaterThanOrEqual(2)
    expect([...rgba.subarray(8, 12)]).toEqual([255, 0, 255, 255])
  })

  test("decode a committed screenshot to the same pixels it encodes", () => {
    const dir = path.resolve(import.meta.dirname, "browser/__screenshots__/visual.browser.test.tsx")
    const first = decodePng(readFileSync(path.join(dir, readdirSync(dir).sort()[0])))
    expect(first.rgba.length).toBe(first.width * first.height * 4)
    expect(decodePng(encodePng(first)).rgba.equals(first.rgba)).toBe(true)
  })
})
