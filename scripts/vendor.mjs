#!/usr/bin/env node
// Copies the distributable part of the design system into a product's tree, for example
//   npm run vendor -- ../browser-relay/extension/vendor/tankster-ui
// The repo is private, so products commit this copy instead of installing the package.
// Stories, tests and Storybook config are left out. VERSION records the package version, a SHA-256
// over every copied file and the file list, so a product can tell whether its copy is current or
// edited, and so this script never deletes work it did not write.
import { createHash, randomBytes } from "node:crypto"
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"

const root = path.resolve(import.meta.dirname, "..")
export const SRC = path.join(root, "src")
const PKG = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"))
const FILES_HEADER = "files:"

/**
 * Every file under `dir`, relative to it with forward slashes, sorted.
 * @param {string} dir
 * @returns {string[]}
 */
function listFiles(dir) {
  /** @type {string[]} */
  const out = []
  /** @param {string} at */
  const walk = (at) => {
    for (const name of readdirSync(at).sort()) {
      const full = path.join(at, name)
      if (statSync(full).isDirectory()) walk(full)
      else out.push(path.relative(dir, full).split(path.sep).join("/"))
    }
  }
  walk(dir)
  return out.sort()
}

/**
 * The files a product needs, relative to src/ with forward slashes: library sources only, never
 * stories or docs.
 * @returns {string[]}
 */
export function distributableFiles() {
  const lib = listFiles(SRC).filter(
    (f) => /^(styles|lib|components)\//.test(f) && /\.(tsx?|css)$/.test(f) && !/\.stories\.tsx?$/.test(f),
  )
  return [...lib, "index.ts"]
}

/**
 * One hash over the relative paths and contents, in a stable order.
 * @param {string[]} files
 * @param {string} [base]
 * @returns {string}
 */
export function contentHash(files, base = SRC) {
  const hash = createHash("sha256")
  for (const file of files) {
    hash.update(file + "\0")
    hash.update(readFileSync(path.join(base, file)))
    hash.update("\0")
  }
  return hash.digest("hex")
}

/**
 * Reads a VERSION file written by this script, or returns null if it is not ours.
 * @param {string} text
 * @returns {{ hash: string, files: string[] } | null}
 */
export function parseVersion(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n")
  if (!lines[0]?.startsWith(`${PKG.name}@`)) return null
  const hash = /^sha256 ([0-9a-f]{64})$/.exec(lines[1] ?? "")?.[1]
  const start = lines.indexOf(FILES_HEADER)
  if (!hash || start < 0) return null
  return { hash, files: lines.slice(start + 1).filter(Boolean) }
}

/**
 * Why an existing folder must not be replaced, or null when it is safe: it is empty, or it is an
 * untouched copy written by this script (same files, same hash).
 * @param {string} dest
 * @returns {string | null}
 */
export function unsafeToReplace(dest) {
  const present = listFiles(dest)
  if (present.length === 0) return null
  const marker = path.join(dest, "VERSION")
  const version = existsSync(marker) ? parseVersion(readFileSync(marker, "utf8")) : null
  if (!version) return `${dest} is not empty and is not a vendored copy of ${PKG.name}. Pick an empty or new folder.`
  const extra = present.filter((f) => f !== "VERSION" && !version.files.includes(f))
  const missing = version.files.filter((f) => !present.includes(f))
  if (extra.length || missing.length) {
    return `${dest} has files the last vendoring did not write (${[...extra, ...missing.map((f) => `missing ${f}`)].join(", ")}).`
  }
  if (contentHash(version.files, dest) !== version.hash) {
    return `${dest} was edited after it was vendored: its files no longer match the hash in VERSION.`
  }
  return null
}

/**
 * Writes a fresh copy into `target`. An existing copy is replaced only when it is untouched (or with
 * `force`); the new copy is built beside it and swapped in, so a failure never leaves half a copy.
 * @param {string} target
 * @param {{ force?: boolean }} [options]
 * @returns {{ files: string[], hash: string }}
 */
export function vendor(target, { force = false } = {}) {
  const dest = path.resolve(target)
  if (dest === root || dest.startsWith(root + path.sep) || root.startsWith(dest + path.sep)) {
    throw new Error("Refusing to vendor into this repository or a folder that contains it.")
  }
  if (existsSync(dest)) {
    const reason = unsafeToReplace(dest)
    if (reason && !force) throw new Error(`${reason} Re-run with --force to replace it anyway.`)
  }

  const files = distributableFiles()
  const hash = contentHash(files)
  const suffix = randomBytes(4).toString("hex")
  const staging = `${dest}.vendor-${suffix}`
  mkdirSync(staging, { recursive: true })
  try {
    for (const file of files) {
      mkdirSync(path.dirname(path.join(staging, file)), { recursive: true })
      cpSync(path.join(SRC, file), path.join(staging, file))
    }
    writeFileSync(
      path.join(staging, "VERSION"),
      `${PKG.name}@${PKG.version}\nsha256 ${hash}\n\n` +
        "Generated by scripts/vendor.mjs in TanksterAI/design-system. Do not edit these files here:\n" +
        "change them in the design system and vendor again.\n\n" +
        `${FILES_HEADER}\n${files.join("\n")}\n`,
    )
  } catch (error) {
    rmSync(staging, { recursive: true, force: true })
    throw error
  }

  if (existsSync(dest)) {
    const old = `${dest}.old-${suffix}`
    renameSync(dest, old)
    renameSync(staging, dest)
    rmSync(old, { recursive: true, force: true })
  } else {
    renameSync(staging, dest)
  }
  return { files, hash }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const force = args.includes("--force")
  const target = args.find((a) => a !== "--force")
  if (!target) {
    console.error("Usage: npm run vendor -- <destination folder> [--force]")
    process.exit(2)
  }
  try {
    const { files, hash } = vendor(target, { force })
    console.log(`Vendored ${files.length} files (${PKG.name}@${PKG.version}, sha256 ${hash.slice(0, 12)}) into ${path.resolve(target)}`)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}
