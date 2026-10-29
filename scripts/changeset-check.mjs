// The Changesets check: a pull request that touches packages/ must add a changeset (.changeset/*.md),
// saying how big the change is and what to put in the changelog. `npx changeset` writes one;
// `npx changeset --empty` records that a change ships nothing (a README fix, a test).
// The "Version packages" pull request is exempt: it consumes the changesets.
//
// Usage: node scripts/changeset-check.mjs [base ref, default origin/main]
import { execFileSync } from "node:child_process"
import path from "node:path"

const ROOT = path.resolve(import.meta.dirname, "..")

/**
 * Whether a list of changed files (with their git status letter) needs and has a changeset.
 * @param {{ status: string, file: string }[]} changes
 * @returns {{ needs: boolean, has: boolean, packages: string[] }}
 */
export function evaluate(changes) {
  const packages = changes.filter((c) => c.file.startsWith("packages/")).map((c) => c.file)
  const has = changes.some((c) => c.status === "A" && /^\.changeset\/[^/]+\.md$/.test(c.file) && c.file !== ".changeset/README.md")
  return { needs: packages.length > 0, has, packages }
}

function main() {
  const head = process.env.GITHUB_HEAD_REF ?? ""
  if (head.startsWith("changeset-release/")) {
    console.log("The Version packages pull request consumes the changesets: nothing to check.")
    return
  }
  const base = process.argv[2] ?? "origin/main"
  const out = execFileSync("git", ["diff", "--name-status", "--no-renames", `${base}...HEAD`], { cwd: ROOT, encoding: "utf8" })
  const changes = out
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [status, file] = line.split("\t")
      return { status: status[0], file }
    })
  const { needs, has, packages } = evaluate(changes)
  if (needs && !has) {
    console.log(
      `::error title=Missing changeset::This pull request changes ${packages.length} file(s) under packages/ (${packages.slice(0, 5).join(", ")}${packages.length > 5 ? ", …" : ""}) but adds no changeset. Run npx changeset (or npx changeset --empty) and commit the file it writes.`,
    )
    process.exit(1)
  }
  console.log(needs ? "packages/ changed, and a changeset is included." : "No package changes: no changeset needed.")
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) main()
