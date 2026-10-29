// Writes the GitHub Release notes for one version of the three packages: the changelog section, the
// tags, and each tarball's SHA-256 (from SHA256SUMS) with the registry's SHA-512 integrity.
//
// Usage: node scripts/release-notes.mjs <version> <SHA256SUMS> [<integrity.json>] > notes.md
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"

const ROOT = path.resolve(import.meta.dirname, "..")
export const PACKAGES = ["@tanksterai/tokens", "@tanksterai/css", "@tanksterai/react"]

/**
 * The changelog section for `version` in a Changesets CHANGELOG.md.
 * @param {string} changelog
 * @param {string} version
 */
export function section(changelog, version) {
  const lines = changelog.replace(/\r\n/g, "\n").split("\n")
  const start = lines.findIndex((l) => l.trim() === `## ${version}`)
  if (start < 0) return ""
  const end = lines.findIndex((l, i) => i > start && /^## /.test(l))
  return lines
    .slice(start + 1, end < 0 ? undefined : end)
    .join("\n")
    .trim()
}

/**
 * @param {string} version
 * @param {string} sums SHA256SUMS text ("<hash>  <file>.tgz" lines)
 * @param {Record<string, string>} integrity package name -> registry dist.integrity
 */
export function notes(version, sums, integrity = {}) {
  const changelog = path.join(ROOT, "packages/css/CHANGELOG.md")
  const body = existsSync(changelog) ? section(readFileSync(changelog, "utf8"), version) : ""
  const hashes = Object.fromEntries(
    sums
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((l) => {
        const [hash, file] = l.split(/\s+/)
        return [file, hash]
      }),
  )
  const rows = PACKAGES.map((name) => {
    const file = `${name.replace("@", "").replace("/", "-")}-${version}.tgz`
    return `| \`${name}@${version}\` | \`${file}\` | \`${hashes[file] ?? "missing"}\` | \`${integrity[name] ?? "not checked"}\` |`
  })
  return [
    `Tankster UI · Ember Glass ${version}, published to GitHub Packages${version.includes("-") ? " under the `next` dist-tag" : ""}.`,
    "",
    body || "_No changelog entry._",
    "",
    "### Packages and checksums",
    "",
    "Products pin these exact versions; their lockfiles record the same SHA-512 integrity.",
    "",
    "| Tag | Tarball | SHA-256 | Registry integrity |",
    "| --- | --- | --- | --- |",
    ...rows,
    "",
    "The SBOM (SPDX, by Syft) and SHA256SUMS are attached.",
    "",
  ].join("\n")
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const [version, sumsFile, integrityFile] = process.argv.slice(2)
  if (!version || !sumsFile) {
    console.error("Usage: node scripts/release-notes.mjs <version> <SHA256SUMS> [<integrity.json>]")
    process.exit(2)
  }
  const integrity = integrityFile && existsSync(integrityFile) ? JSON.parse(readFileSync(integrityFile, "utf8")) : {}
  process.stdout.write(notes(version, readFileSync(sumsFile, "utf8"), integrity))
}
