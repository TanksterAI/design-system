// Writes the GitHub Release notes for one version of the three packages: each package's changelog
// section, the tags, and each tarball's SHA-256 (from SHA256SUMS) with the registry's SHA-512 integrity.
//
// Also writes the body of the Version packages pull request (release.yml), from the same changelogs.
//
// Usage: node scripts/release-notes.mjs <version> <SHA256SUMS> [<integrity.json>] > notes.md
//        node scripts/release-notes.mjs --version-pr <version> > body.md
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

/** What Changesets writes for a package of a fixed group that had nothing of its own. */
const NOTHING = "No changes in this release."

/**
 * Every package's changelog section for `version`, each under its own heading, leaving out the ones
 * with nothing of their own. The packages are released as one fixed group, so a release often changes
 * only one of them (1.0.1 changed only @tanksterai/react): reading one package's changelog alone loses
 * the change.
 * @param {string} version
 * @param {Record<string, string>} [changelogs] each package's CHANGELOG.md text by name (read from disk when left out)
 * @returns {string} Markdown, or "" when no package has an entry
 */
export function changes(version, changelogs) {
  const seen = new Set()
  return PACKAGES.map((name) => {
    let text = changelogs?.[name]
    if (text === undefined) {
      const file = path.join(ROOT, "packages", name.split("/")[1], "CHANGELOG.md")
      text = existsSync(file) ? readFileSync(file, "utf8") : ""
    }
    const body = unseen(section(text, version), seen)
    if (!body || body === NOTHING) return ""
    // A section's own headings (### Patch Changes) sit one level under the package's heading.
    return `### ${name}\n\n${body.replace(/^(#{3,5}) /gm, "#$1 ")}`
  })
    .filter(Boolean)
    .join("\n\n")
}

/**
 * A changelog section without the entries already in `seen` (which it adds to), and without any
 * heading left with no entries. Changesets writes a changeset that names several packages into each
 * of their changelogs, so the notes would otherwise repeat it once per package.
 * @param {string} body
 * @param {Set<string>} seen
 */
function unseen(body, seen) {
  // Blocks: a heading line, an entry ("- " and every following line that is indented or blank and
  // followed by more indented text), or any other paragraph line.
  const lines = body.split("\n")
  const blocks = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (/^- /.test(line)) {
      let end = i + 1
      while (end < lines.length) {
        if (/^\s+\S/.test(lines[end])) end++
        else if (lines[end].trim() === "" && /^\s+\S/.test(lines.slice(end).find((l) => l.trim() !== "") ?? "")) end++
        else break
      }
      blocks.push({ kind: "entry", text: lines.slice(i, end).join("\n") })
      i = end - 1
    } else if (/^#{1,6} /.test(line)) blocks.push({ kind: "heading", text: line })
    else if (line.trim() !== "") blocks.push({ kind: "text", text: line })
  }
  const kept = blocks.filter((b) => {
    if (b.kind !== "entry") return true
    if (seen.has(b.text)) return false
    seen.add(b.text)
    return true
  })
  // A heading stays only if an entry or text follows it before the next heading.
  const out = kept.filter((b, i) => b.kind !== "heading" || (kept[i + 1] && kept[i + 1].kind !== "heading"))
  // Changesets' layout: a blank line around headings and between paragraphs, entries back to back.
  return out
    .map((b, i) => (i > 0 && !(b.kind === "entry" && out[i - 1].kind === "entry") ? `\n${b.text}` : b.text))
    .join("\n")
    .trim()
}

/**
 * @param {string} version
 * @param {string} sums SHA256SUMS text ("<hash>  <file>.tgz" lines)
 * @param {Record<string, string>} integrity registry dist.integrity by package spec ("@tanksterai/css@1.0.0",
 *   as release.yml writes integrity.json) or by package name
 * @param {Record<string, string>} [changelogs] each package's CHANGELOG.md text by name (read from disk when left out)
 */
export function notes(version, sums, integrity = {}, changelogs = undefined) {
  const body = changes(version, changelogs)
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
    return `| \`${name}@${version}\` | \`${file}\` | \`${hashes[file] ?? "missing"}\` | \`${integrity[`${name}@${version}`] ?? integrity[name] ?? "not checked"}\` |`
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

/**
 * The Version packages pull request's body: what merging it releases.
 * @param {string} version
 * @param {Record<string, string>} [changelogs] each package's CHANGELOG.md text by name (read from disk when left out)
 */
export function versionPrBody(version, changelogs) {
  return [
    `Merging this releases \`${PACKAGES.join("`, `")}\` **${version}**${version.includes("-") ? " under the `next` dist-tag" : ""}: release.yml builds them, runs every gate on the built packages, publishes the tested tarballs to GitHub Packages, tags each package and creates the GitHub Release.`,
    "",
    "Opened by release.yml from the pending changesets. Do not edit this branch: it is rewritten whenever another changeset lands on main.",
    "",
    `## ${version}`,
    "",
    changes(version, changelogs) || "_No changelog entry._",
    "",
  ].join("\n")
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1])) && process.argv[2] === "--version-pr") {
  if (!process.argv[3]) {
    console.error("Usage: node scripts/release-notes.mjs --version-pr <version>")
    process.exit(2)
  }
  process.stdout.write(versionPrBody(process.argv[3]))
} else if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const [version, sumsFile, integrityFile] = process.argv.slice(2)
  if (!version || !sumsFile) {
    console.error("Usage: node scripts/release-notes.mjs <version> <SHA256SUMS> [<integrity.json>]")
    process.exit(2)
  }
  const integrity = integrityFile && existsSync(integrityFile) ? JSON.parse(readFileSync(integrityFile, "utf8")) : {}
  process.stdout.write(notes(version, readFileSync(sumsFile, "utf8"), integrity))
}
