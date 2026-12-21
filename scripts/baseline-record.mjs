// Writes the review record the baseline gate asks for: every baseline changed since the base, with its
// old and new git blob, who reviewed it, when, and what they found. It records the comparison the
// pictures came from (comparison.json, written by scripts/baseline-images.mjs) and refuses when the
// branch no longer holds exactly those changes. Run it only after looking at the pictures, and never as
// the agent that made the change.
//
// Usage: node scripts/baseline-record.mjs --reviewer "<label>" --finding "<one line>"
//        [--pictures build/visual-review] [--base origin/main]
// Then commit the file it writes. A record this branch committed earlier is removed: it describes
// pictures that are no longer these.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import { parseArgs } from "node:util"

import { changesSince, git, parseReview, recorded, REVIEWS, SHOTS } from "./baseline-gate.mjs"

function main() {
  const { values } = parseArgs({ options: { base: { type: "string", default: "origin/main" }, pictures: { type: "string", default: "build/visual-review" }, reviewer: { type: "string" }, finding: { type: "string" } } })
  const cwd = git(process.cwd(), "rev-parse", "--show-toplevel").trim()
  if (git(cwd, "status", "--porcelain", "--", SHOTS).trim()) throw new Error(`${SHOTS} has uncommitted changes: a record describes committed pictures`)
  const dirty = git(cwd, "status", "--porcelain", "--untracked-files=all", "--", REVIEWS).trim()
  if (dirty) throw new Error(`commit or remove these first, so that nothing of yours is deleted:\n${dirty}`)
  const base = git(cwd, "merge-base", values.base, "HEAD").trim()
  const changes = changesSince(cwd, base, SHOTS)
  if (changes.length === 0) throw new Error(`no baseline changed since ${base}: nothing to record`)
  const seen = JSON.parse(readFileSync(path.resolve(values.pictures, "comparison.json"), "utf8"))
  const now = Object.fromEntries(changes.map((c) => [c.path, recorded(c)]))
  const same = Object.keys(seen.changes).length === changes.length && changes.every((c) => seen.changes[c.path] === now[c.path])
  if (!same) throw new Error("the baselines changed since these pictures were made: run baseline-images.mjs again and look again")
  const review = {
    // Makes this record's content unlike an earlier one of the same change, which the gate refuses.
    base: seen.base,
    reviewer: values.reviewer ?? "",
    date: new Date().toISOString().slice(0, 10),
    finding: values.finding ?? "",
    changes: seen.changes,
  }
  const text = `${JSON.stringify(review, null, 2)}\n`
  parseReview(text)
  const branch = git(cwd, "rev-parse", "--abbrev-ref", "HEAD").trim().replace(/[^A-Za-z0-9]+/g, "-")
  // Never the name of a record that exists: overwriting one does not count as adding one.
  const file = `${REVIEWS}/${branch}-${new Date().toISOString().replace(/\D/g, "")}.json`
  const committed = git(cwd, "ls-files", "-z", "--", REVIEWS).split("\0").filter(Boolean)
  const onBase = new Set([base, values.base].flatMap((ref) => git(cwd, "ls-tree", "-r", "-z", "--name-only", ref, "--", REVIEWS).split("\0")))
  for (const old of committed) if (old.endsWith(".json") && !onBase.has(old)) rmSync(path.join(cwd, old), { force: true })
  mkdirSync(path.join(cwd, REVIEWS), { recursive: true })
  writeFileSync(path.join(cwd, file), text)
  console.log(`Wrote ${file} for ${changes.length} baseline(s). Commit it (git add -A ${REVIEWS}) and push.`)
}

main()
