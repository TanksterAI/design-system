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
 * Removes the comments of a stylesheet, but not a comment-like text inside a quoted string (a font-family of
 * "x/*" must not swallow the rule after it). An unterminated comment or string throws: it cannot be parsed.
 *
 * @param {string} text
 * @returns {string}
 */
export function stripComments(text) {
  let out = ""
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (ch === '"' || ch === "'") {
      let j = i + 1
      while (j < text.length && text[j] !== ch) {
        // A CSS string cannot span a newline (LF, CR, CRLF or FF): an unterminated quote must not
        // swallow the rule after it. An escaped newline is a continuation, and CRLF is one newline.
        if (text[j] === "\n" || text[j] === "\r" || text[j] === "\f") throw new Error("fonts.css has an unterminated string")
        if (text[j] === "\\") j += text.startsWith("\r\n", j + 1) ? 3 : 2
        else j += 1
      }
      if (j >= text.length) throw new Error("fonts.css has an unterminated string")
      out += text.slice(i, j + 1)
      i = j + 1
    } else if (ch === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2)
      if (end === -1) throw new Error("fonts.css has an unterminated comment")
      out += " "
      i = end + 2
    } else {
      out += ch
      i += 1
    }
  }
  return out
}

/**
 * @param {{ css: string, fontsCss: string, woff2: (file: string) => Buffer, licence: (name: string) => string }} parts
 * @returns {string} the embedded sheet
 */
export function renderEmbeddedSheet({ css, fontsCss, woff2, licence }) {
  // Comments are removed first, so a commented-out rule is neither embedded nor counted. Rules are then matched
  // case-insensitively, and whatever is left must be empty: a rule the pattern cannot see (an uppercase at-rule
  // that is not flat, an @supports wrapper, an @import) would otherwise be dropped without an error.
  const stripped = stripComments(fontsCss)
  const blocks = stripped.match(/@font-face\s*\{[^{}]*\}/gi) ?? []
  const leftover = stripped.replace(/@font-face\s*\{[^{}]*\}/gi, "").trim()
  if (leftover !== "") {
    const cause = leftover.includes("{") ? " (a block holds a nested brace, or a rule is not flat)" : ""
    throw new Error(`fonts.css has text outside flat @font-face rules${cause}: ${leftover.slice(0, 80)}`)
  }
  const faces = []
  for (const block of blocks) {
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
