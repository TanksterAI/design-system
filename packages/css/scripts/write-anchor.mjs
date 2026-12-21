// Writes the two committed files of a build, at the repository root: dist/fixtures/tankster.css.ts (the built
// checked sheet) and dist/SHA256SUMS (its release anchor, which a reviewer reads at the release tag). Run by
// npm run version-packages, so the release commit carries both, and by npm run refresh-fixture.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { renderAnchor, SHEET_MODULE, verifyCheckedSheet } from "./checked-sheet.mjs"

/**
 * @param {{ module: string, version: string, out: string }} paths the built module, the package's version and
 *   the root dist/ directory
 */
export function writeAnchor({ module, version, out }) {
  const text = readFileSync(module, "utf8")
  const check = verifyCheckedSheet(text)
  if (!check.ok) throw new Error(`${module}: ${check.reason}`)
  if (check.version !== version) throw new Error(`${module} is ${check.version}, not ${version}: build first`)
  mkdirSync(path.join(out, "fixtures"), { recursive: true })
  writeFileSync(path.join(out, "fixtures", SHEET_MODULE), text)
  writeFileSync(path.join(out, "SHA256SUMS"), renderAnchor(text, version))
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(import.meta.dirname, "..")
  const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"))
  writeAnchor({ module: path.join(root, "dist", SHEET_MODULE), version, out: path.resolve(root, "../../dist") })
}
