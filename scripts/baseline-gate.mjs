// The baseline review gate: a change to the visual baselines (test/browser/__screenshots__) passes only
// with a committed review record that names exactly those changes, each path with the git blob it
// replaces and the new one ("<old>..<new>", "added..<new>" or "<old>..deleted"). Agents may refresh the
// baselines (the update-baselines workflow), so this is what stands where a person did: a separate agent
// compares the old and new pictures (scripts/baseline-images.mjs) and writes the record
// (scripts/baseline-record.mjs). That the reviewer is separate, and looked, is a rule of the process;
// nothing here can prove it.
//
// One record is one file in test/visual-reviews/, so parallel pull requests never conflict. Only a
// record ADDED by the diff being checked counts, and not a copy of one in the base's history: an earlier
// pull request's record approves nothing. A later change to either picture no longer matches the record,
// so it fails again.
//
// Usage: node scripts/baseline-gate.mjs (in ci.yml). It reads committed content only, and fails closed:
// any event, base or history it cannot work with is an error, never a pass.
// Environment: GITHUB_EVENT_NAME and GITHUB_REF (set by Actions), BEFORE (push), DEFAULT_BRANCH
// (pull_request and workflow_dispatch).
import { execFileSync } from "node:child_process"
import path from "node:path"

export const SHOTS = "test/browser/__screenshots__"
export const REVIEWS = "test/visual-reviews"

/**
 * @typedef {{ path: string, status: string, mode: string, oldSha: string, newSha: string }} Change
 * @typedef {{ reviewer: string, date: string, finding: string, changes: Record<string, string> }} Review
 */

/**
 * @param {string} cwd
 * @param {string[]} args
 */
export const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 })

/**
 * The files under `dir` that differ between the commit `base` and HEAD. A rename is a deletion and an addition.
 * @param {string} cwd the repository's top directory
 * @param {string} base
 * @param {string} dir
 * @returns {Change[]}
 */
export function changesSince(cwd, base, dir) {
  const fields = git(cwd, "diff", "--raw", "-z", "--no-renames", "--no-abbrev", "--no-ext-diff", "--ignore-submodules=none", base, "HEAD", "--", dir).split("\0")
  /** @type {Change[]} */
  const out = []
  for (let i = 0; i + 1 < fields.length; i += 2) {
    const [, mode, oldSha, newSha, status] = fields[i].slice(1).split(" ")
    out.push({ path: fields[i + 1], status, mode, oldSha, newSha })
  }
  return out
}

/** What a record must say of a change. @param {Change} change */
export const recorded = (change) => `${change.status === "A" ? "added" : change.oldSha}..${change.status === "D" ? "deleted" : change.newSha}`

/**
 * A record's content, checked.
 * @param {string} text
 * @returns {Review}
 */
export function parseReview(text) {
  const review = JSON.parse(text)
  for (const key of ["reviewer", "date", "finding"]) {
    const value = review?.[key]
    if (typeof value !== "string" || !value.trim() || /[\r\n]/.test(value)) throw new Error(`"${key}" must be one non-empty line`)
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(review.date)) throw new Error(`"date" must be YYYY-MM-DD`)
  if (typeof review.changes !== "object" || review.changes === null || Array.isArray(review.changes)) throw new Error(`"changes" must map each path to "<old>..<new>"`)
  return review
}

/**
 * What a record says, however its file is written: layout, key order and extra keys change nothing.
 * @param {string} text
 */
function canonical(text) {
  const { base, reviewer, date, finding, changes } = JSON.parse(text)
  const pairs = Object.entries(changes ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))
  return JSON.stringify([base, reviewer, date, finding, pairs])
}

/**
 * Every review record the history of `base` has held, as canonical() text.
 * @param {string} cwd
 * @param {string} base
 */
function earlierRecords(cwd, base) {
  const log = git(cwd, "log", "-m", "--full-history", "--no-renames", "--no-abbrev", "--raw", "--format=", base, "--", REVIEWS)
  const blobs = new Set(log.split("\n").flatMap((line) => (line.startsWith(":") ? [line.split(" ")[3]] : [])))
  const said = new Set()
  for (const blob of blobs) {
    if (/^0+$/.test(blob)) continue
    const text = git(cwd, "cat-file", "blob", blob)
    try {
      said.add(canonical(text))
    } catch {
      // Not JSON: it never was a record.
    }
  }
  return said
}

/**
 * Text that came from the branch, safe to print: no new line or "##[" can start a workflow command.
 * @param {string} text
 */
export const printable = (text) =>
  text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`).replaceAll("##[", "## [")

/**
 * Why the baseline changes since `base` are not reviewed; empty when they are, or when there are none.
 * @param {string} cwd the repository's top directory
 * @param {string} base
 * @returns {{ changes: Change[], problems: string[] }}
 */
export function check(cwd, base) {
  const changes = changesSince(cwd, base, SHOTS)
  /** @type {string[]} */
  const problems = []
  if (changes.length === 0) return { changes, problems }
  const wanted = new Map(changes.map((c) => [c.path, recorded(c)]))
  const covered = new Set()
  for (const change of changes) {
    if (change.status !== "D" && !/^100(644|755)$/.test(change.mode)) problems.push(`${change.path} is not a regular file (mode ${change.mode})`)
  }
  const earlier = earlierRecords(cwd, base)
  for (const file of changesSince(cwd, base, REVIEWS)) {
    if (file.status !== "A" || !file.path.endsWith(".json")) continue
    let review
    try {
      const text = git(cwd, "cat-file", "blob", file.newSha)
      review = parseReview(text)
      if (earlier.has(canonical(text))) {
        problems.push(`${file.path} is a copy of an earlier record: it approves nothing`)
        continue
      }
    } catch (e) {
      problems.push(`${file.path} is not a valid review record: ${/** @type {Error} */ (e).message}`)
      continue
    }
    for (const [shot, value] of Object.entries(review.changes)) {
      if (wanted.get(shot) === value) covered.add(shot)
      else problems.push(`${file.path} is stale: it records ${shot} as ${value}, which is not this diff's change to it`)
    }
  }
  for (const [shot, value] of wanted) if (!covered.has(shot)) problems.push(`not reviewed: ${shot} (${value})`)
  return { changes, problems }
}

/**
 * The commit to compare HEAD with, for the event this run is.
 * @param {string} cwd
 * @param {Record<string, string | undefined>} env
 */
export function baseCommit(cwd, env) {
  if (git(cwd, "rev-parse", "--is-shallow-repository").trim() !== "false") throw new Error("this checkout is shallow: check out with fetch-depth: 0")
  /** @param {string} ref */
  const commit = (ref) => git(cwd, "rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`).trim()
  /** @param {string} ref */
  const mergeBase = (ref) => git(cwd, "merge-base", commit(ref), "HEAD").trim()
  /** @param {string} name */
  const need = (name) => {
    const value = env[name]
    if (!value) throw new Error(`${name} is not set`)
    return value
  }
  switch (env.GITHUB_EVENT_NAME) {
    case "push": {
      // What the push added to the branch. All zeros (a new branch) names no commit, so it fails.
      return commit(need("BEFORE"))
    }
    case "pull_request":
    case "workflow_dispatch": {
      // Compare with where the branch left the DEFAULT branch, whatever the pull request's base: a new
      // base starts no new run, so a green result against another branch would outlive a retarget.
      // update-baselines and lockfiles start ci.yml on a branch, compared the same way. On the default branch itself that would be HEAD, and the gate would check nothing, so
      // there it compares with the commit before.
      const branch = need("DEFAULT_BRANCH")
      return env.GITHUB_EVENT_NAME === "workflow_dispatch" && need("GITHUB_REF") === `refs/heads/${branch}` ? commit("HEAD^1") : mergeBase(`refs/remotes/origin/${branch}`)
    }
    default:
      throw new Error(`no base is defined for the event "${env.GITHUB_EVENT_NAME ?? ""}"`)
  }
}

function main() {
  try {
    const cwd = git(process.cwd(), "rev-parse", "--show-toplevel").trim()
    const base = baseCommit(cwd, process.env)
    const { changes, problems } = check(cwd, base)
    if (problems.length === 0) {
      console.log(changes.length === 0 ? `No visual baselines changed since ${base}.` : `All ${changes.length} changed baseline(s) since ${base} have a review record.`)
      return
    }
    for (const problem of problems) console.log(printable(problem))
    console.log(
      `::error title=Visual baselines not reviewed::${problems.length} problem(s) with the baseline changes since ${base}. An agent that did not make the change compares the pictures (node scripts/baseline-images.mjs) and records it (node scripts/baseline-record.mjs); see the README.`,
    )
  } catch (e) {
    console.log(`::error title=Baseline review gate could not run::${printable(/** @type {Error} */ (e).message)}`)
  }
  process.exit(1)
}

if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) main()
