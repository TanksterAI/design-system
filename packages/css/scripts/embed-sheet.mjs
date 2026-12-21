// The embedded sheet: dist/tankster.css with the Geist and Geist Mono faces inside it as woff2 data URLs,
// so one file is the whole typeface and needs no request. This is the sheet the consumers vendor
// (mcp-workers' scripts/vendor-ember-glass.mjs builds the same bytes from tankster.css and fonts.css); the
// build writes it as dist/tankster.embedded.css, beside the unchanged tankster.css and fonts.css.
//
// The layout is fixed: tankster.css, one newline, then each licence (fonts/LICENSE-Geist.txt and
// fonts/LICENSE-GeistMono.txt, trimmed, inside a comment), then every @font-face of fonts.css in its order
// with the local woff2 replaced by a data URL and single quotes changed to double, each followed by a newline.
import { readFileSync } from "node:fs"
import path from "node:path"

export const EMBEDDED_SHEET_SOURCE = "tankster.css"
export const EMBEDDED_SHEET_OUTPUT = "tankster.embedded.css"
const LICENCES = ["LICENSE-Geist.txt", "LICENSE-GeistMono.txt"]

/**
 * @param {{ css: string, fontsCss: string, woff2: (file: string) => Buffer, licence: (name: string) => string }} parts
 * @returns {string} the embedded sheet
 */
export function renderEmbeddedSheet({ css, fontsCss, woff2, licence }) {
  // Rules are matched case-insensitively, and whatever is left once the flat @font-face blocks and comments are
  // removed must be empty: a rule the pattern cannot see (an uppercase at-rule, an @supports wrapper, an @import)
  // would otherwise be dropped from the embedded sheet without an error.
  const blocks = fontsCss.match(/@font-face\s*\{[^{}]*\}/gi) ?? []
  const leftover = fontsCss.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@font-face\s*\{[^{}]*\}/gi, "").trim()
  if (leftover !== "") throw new Error(`fonts.css has text outside flat @font-face rules: ${leftover.slice(0, 80)}`)
  const faces = []
  for (const block of blocks) {
    // The pattern stops at the first }, so a block with a nested rule would match short: one { and one } only.
    if ((block.match(/[{}]/g) ?? []).join("") !== "{}") throw new Error("an @font-face block holds a nested brace")
    const local = /url\(\.\/(fonts\/[^)]+\.woff2)\)/.exec(block)
    if (!local) throw new Error("an @font-face without a local woff2 file")
    // A path segment of .. would read a file outside dist/ into the published sheet.
    if (local[1].split("/").includes("..") || local[1].includes("\\")) throw new Error(`refused font path ${local[1]}`)
    const data = `url("data:font/woff2;base64,${woff2(local[1]).toString("base64")}")`
    faces.push(block.replace(local[0], data).replace(/'/g, '"'))
  }
  if (faces.length === 0) throw new Error("fonts.css holds no @font-face")
  const licences = LICENCES.map((name) => {
    const text = licence(name).trim()
    if (text.includes("*/")) throw new Error(`${name} contains */ and cannot sit in a comment`)
    return `/* ${name}\n${text}\n*/`
  })
  const fontSection = `${licences.join("\n")}\n${faces.join("\n")}\n`
  // Only the embedded font data may use url(): nothing else may load from outside, and nothing may end the style element.
  const withoutFontData = fontSection.replace(/url\("data:font\/woff2;base64,[A-Za-z0-9+/=]+"\)/g, "")
  if (/url\s*\(|@import|image-set\s*\(|<!--|<\/style/i.test(withoutFontData)) {
    throw new Error("the font section loads something other than the embedded woff2 data")
  }
  return `${css}\n${fontSection}`
}

/**
 * Reads the parts from a built dist/ and renders the embedded sheet.
 *
 * @param {string} dist the package's dist directory
 * @returns {string}
 */
export function embedSheetFromDist(dist) {
  return renderEmbeddedSheet({
    css: readFileSync(path.join(dist, EMBEDDED_SHEET_SOURCE), "utf8"),
    fontsCss: readFileSync(path.join(dist, "fonts.css"), "utf8"),
    woff2: (file) => readFileSync(path.join(dist, file)),
    licence: (name) => readFileSync(path.join(dist, "fonts", name), "utf8"),
  })
}
