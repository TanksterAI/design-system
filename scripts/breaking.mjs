// The breaking-change gate. Diffs api/public-api.json against the one in the last tagged release
// (the newest @tanksterai/css@x.y.z tag, pushed just before publishing; the three packages share a
// version) and fails when something was removed or renamed (a rename is a removal plus an addition)
// unless the affected package carries a `major` changeset, or its version has already been bumped to
// a new major (the "Version packages" pull request, where the changesets have been consumed).
//
// Usage: node scripts/breaking.mjs [--base <git ref>]
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"

const ROOT = path.resolve(import.meta.dirname, "..")

/** @param {string[]} args */
const git = (args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim()

/**
 * Everything in `before` that `after` no longer has, by the package that owns it.
 * @param {any} before
 * @param {any} after
 * @returns {Record<string, string[]>}
 */
export function removals(before, after) {
  /** @type {Record<string, string[]>} */
  const out = { "@tanksterai/tokens": [], "@tanksterai/css": [], "@tanksterai/react": [] }
  /** @param {string[]} a @param {string[]} b */
  const gone = (a = [], b = []) => a.filter((x) => !new Set(b).has(x))
  for (const [file, names] of Object.entries(before.tokens ?? {})) {
    for (const n of gone(/** @type {string[]} */ (names), after.tokens?.[file])) out["@tanksterai/tokens"].push(`token ${n} (${file})`)
  }
  for (const n of gone(before.classes, after.classes)) out["@tanksterai/css"].push(`class .${n}`)
  for (const n of gone(before.slots, after.slots)) out["@tanksterai/css"].push(`data-slot="${n}"`)
  for (const n of gone(before.recipes, after.recipes)) out["@tanksterai/css"].push(`recipe ${n}`)
  for (const [name, was] of Object.entries(before.components ?? {})) {
    const now = after.components?.[name]
    if (!now) {
      out["@tanksterai/react"].push(`export ${name}`)
      continue
    }
    for (const [prop, p] of Object.entries(/** @type {any} */ (was).props ?? {})) {
      const q = now.props?.[prop]
      if (!q) out["@tanksterai/react"].push(`prop ${name}.${prop}`)
      else {
        for (const v of gone(p.values ?? [], q.values ?? p.values ?? [])) out["@tanksterai/react"].push(`value ${name}.${prop}="${v}"`)
        if (p.optional && !q.optional) out["@tanksterai/react"].push(`prop ${name}.${prop} became required`)
      }
    }
  }
  return out
}

/**
 * The bump each package gets from the pending changesets.
 * @param {string} dir
 * @returns {Record<string, string[]>}
 */
export function pendingBumps(dir = path.join(ROOT, ".changeset")) {
  /** @type {Record<string, string[]>} */
  const bumps = {}
  if (!existsSync(dir)) return bumps
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".md") && f !== "README.md")) {
    const front = /^---\n([\s\S]*?)\n---/.exec(readFileSync(path.join(dir, file), "utf8").replace(/\r\n/g, "\n"))?.[1] ?? ""
    for (const m of front.matchAll(/^\s*["']?(@tanksterai\/[\w-]+)["']?\s*:\s*(major|minor|patch)\s*$/gm)) {
      ;(bumps[m[1]] ??= []).push(m[2])
    }
  }
  return bumps
}

/** @param {string} v */
const major = (v) => Number(v.split(".")[0])

function main() {
  const argBase = process.argv.indexOf("--base")
  let base = argBase > 0 ? process.argv[argBase + 1] : ""
  if (!base) {
    try {
      git(["fetch", "--quiet", "--tags", "origin"])
    } catch {
      // A local run without a remote: use whatever tags are here.
    }
    base = git(["tag", "--list", "@tanksterai/css@*", "--sort=-v:refname"]).split("\n").filter(Boolean)[0] ?? ""
  }
  if (!base) {
    console.log("::notice title=Breaking changes::No release has been published yet, so there is nothing to compare against.")
    return
  }
  let before
  try {
    before = JSON.parse(git(["show", `${base}:api/public-api.json`]))
  } catch {
    console.log(`::notice title=Breaking changes::${base} has no api/public-api.json, so there is nothing to compare against.`)
    return
  }
  const after = JSON.parse(readFileSync(path.join(ROOT, "api/public-api.json"), "utf8"))
  const removed = removals(before, after)
  const bumps = pendingBumps()
  const baseVersion = base.split("@").pop() ?? "0.0.0"
  let failed = false
  for (const [pkg, items] of Object.entries(removed)) {
    if (!items.length) continue
    const dir = pkg.replace("@tanksterai/", "packages/")
    const version = JSON.parse(readFileSync(path.join(ROOT, dir, "package.json"), "utf8")).version
    const allowed = bumps[pkg]?.includes("major") || major(version) > major(baseVersion)
    const list = items.slice(0, 50).join(", ") + (items.length > 50 ? `, and ${items.length - 50} more` : "")
    if (allowed) {
      console.log(`${pkg}: ${items.length} removal(s) since ${base}, covered by a major bump: ${list}`)
    } else {
      failed = true
      console.log(
        `::error title=Breaking change without a major changeset::${pkg} removes or renames ${items.length} thing(s) since ${base}: ${list}. Add a changeset with "${pkg}": major (npx changeset), or keep them.`,
      )
    }
  }
  if (failed) process.exit(1)
  console.log(`No unapproved breaking changes since ${base}.`)
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) main()
