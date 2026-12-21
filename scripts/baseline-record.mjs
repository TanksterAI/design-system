// Writes the review record the baseline gate asks for: every baseline changed since the base, with its
// old and new git blob, who reviewed it, when, and what they found. Run it only after looking at
// the pictures (scripts/baseline-images.mjs), and never as the agent that made the change.
//
// Usage: node scripts/baseline-record.mjs --reviewer "<label>" --finding "<one line>" [--base origin/main]
// It records what is committed, then commit the file it writes. A record this branch added earlier is
// removed: it describes pictures that are no longer these.
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import { parseArgs } from "node:util"

import { changesSince, git, parseReview, recorded, REVIEWS, SHOTS } from "./baseline-gate.mjs"

function main() {
  const { values } = parseArgs({ options: { base: { type: "string", default: "origin/main" }, reviewer: { type: "string" }, finding: { type: "string" } } })
  const cwd = git(process.cwd(), "rev-parse", "--show-toplevel").trim()
  if (git(cwd, "status", "--porcelain", "--", SHOTS).trim()) throw new Error(`${SHOTS} has uncommitted changes: a record describes committed pictures`)
  const base = git(cwd, "merge-base", values.base, "HEAD").trim()
  const changes = changesSince(cwd, base, SHOTS)
  if (changes.length === 0) throw new Error(`no baseline changed since ${base}: nothing to record`)
  const review = {
    // Makes this record's content unlike an earlier one of the same change, which the gate refuses.
    base,
    reviewer: values.reviewer ?? "",
    date: new Date().toISOString().slice(0, 10),
    finding: values.finding ?? "",
    changes: Object.fromEntries(changes.map((c) => [c.path, recorded(c)])),
  }
  const text = `${JSON.stringify(review, null, 2)}\n`
  parseReview(text)
  const branch = git(cwd, "rev-parse", "--abbrev-ref", "HEAD").trim().replace(/[^A-Za-z0-9]+/g, "-")
  // Never the name of a record that exists: overwriting one does not count as adding one.
  const file = `${REVIEWS}/${branch}-${new Date().toISOString().replace(/\D/g, "")}.json`
  const untracked = git(cwd, "ls-files", "-z", "--others", "--cached", "--", REVIEWS).split("\0").filter(Boolean)
  const onBase = new Set([base, values.base].flatMap((ref) => git(cwd, "ls-tree", "-r", "-z", "--name-only", ref, "--", REVIEWS).split("\0")))
  for (const old of untracked) if (old.endsWith(".json") && !onBase.has(old)) rmSync(path.join(cwd, old), { force: true })
  mkdirSync(path.join(cwd, REVIEWS), { recursive: true })
  writeFileSync(path.join(cwd, file), text)
  console.log(`Wrote ${file} for ${changes.length} baseline(s). Commit it (git add -A ${REVIEWS}) and push.`)
}

main()
