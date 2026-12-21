// The build's font step: dist/fonts/ (every normal-style subset Fontsource ships, and the licences) and
// dist/fonts.css. The whole file is written here, so test/fonts.test.ts judges exactly what the build publishes.
import { copyFileSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"

import { doubleQuoted } from "./embed-sheet.mjs"

/**
 * @param {{ packages: { name: string, label: string, dir: string }[], dist: string, banner: string }} step
 *   the Fontsource packages, a dist/ that has a fonts/ directory, and fonts.css's first line
 * @returns {{ faces: string[], preload: string[] }} the @font-face rules, and the files worth preloading
 */
export function writeFonts({ packages, dist, banner }) {
  /** @type {string[]} */
  const faces = []
  /** @type {string[]} */
  const preload = []
  for (const { name, label, dir } of packages) {
    const index = readFileSync(path.join(dir, "index.css"), "utf8")
    for (const block of index.match(/@font-face\s*\{[^}]*\}/g) ?? []) {
      const file = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(block)?.[1]
      if (!file) throw new Error(`${name}: an @font-face without a woff2 file`)
      if (!/font-display:\s*swap/.test(block)) throw new Error(`${name}: ${file} is not font-display: swap`)
      copyFileSync(path.join(dir, "files", file), path.join(dist, "fonts", file))
      faces.push(doubleQuoted(block.replace(`url(./files/${file})`, `url(./fonts/${file})`), `${name}/index.css`))
      if (/-latin-wght-normal\.woff2$/.test(file)) preload.push(`fonts/${file}`)
    }
    copyFileSync(path.join(dir, "LICENSE"), path.join(dist, "fonts", `LICENSE-${label}.txt`))
  }
  writeFileSync(path.join(dist, "fonts.css"), `${banner}${faces.join("\n\n")}\n`)
  return { faces, preload }
}
