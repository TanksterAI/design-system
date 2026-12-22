// The embedded sheet: dist/tankster.css with the Geist and Geist Mono faces inside it as woff2 data URLs,
// so one file is the whole typeface and needs no request. This is the sheet the consumers vendor
// (mcp-workers' scripts/vendor-ember-glass.mjs builds the same bytes from tankster.css and fonts.css); the
// build writes it as dist/tankster.embedded.css, beside the unchanged tankster.css and fonts.css.
//
// The layout is fixed: tankster.css, one newline, then each licence (fonts/LICENSE-Geist.txt and
// fonts/LICENSE-GeistMono.txt, trimmed, inside a comment), then every @font-face of fonts.css in its order
// with the local woff2 replaced by a data URL and single-quoted strings written in double quotes, each followed by a
// newline.
import { readFileSync } from "node:fs"
import path from "node:path"

export const EMBEDDED_SHEET_SOURCE = "tankster.css"
export const EMBEDDED_SHEET_OUTPUT = "tankster.embedded.css"
const LICENCES = ["LICENSE-Geist.txt", "LICENSE-GeistMono.txt"]

// A url( that starts a url token: not the end of a longer name such as myurl(.
const URL_START = /(?<![-\w\\\u0080-\uffff])url\(/iy

/**
 * Splits a stylesheet into the runs that have to be told apart: quoted strings, unquoted url() tokens (a /* or
 * a quote inside one is part of the address), comments, and everything else, where an escape such as \' stays
 * with its character. An unterminated string, url or comment throws: it cannot be parsed.
 *
 * @param {string} text
 * @param {string} file the stylesheet's name, for those errors
 * @returns {Generator<{ type: "string" | "url" | "comment" | "other", text: string }>}
 */
function* runs(text, file) {
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    URL_START.lastIndex = i
    let end = i + 1
    /** @type {"string" | "url" | "comment" | "other"} */
    let type = "other"
    if (ch === '"' || ch === "'") {
      type = "string"
      while (end < text.length && text[end] !== ch) {
        // A CSS string cannot span a newline (LF, CR, CRLF or FF): an unterminated quote must not
        // swallow the rule after it. An escaped newline is a continuation, and CRLF is one newline.
        if (text[end] === "\n" || text[end] === "\r" || text[end] === "\f") throw new Error(`${file} has an unterminated string`)
        if (text[end] === "\\") end += text.startsWith("\r\n", end + 1) ? 3 : 2
        else end += 1
      }
      if (end >= text.length) throw new Error(`${file} has an unterminated string`)
      end += 1
    } else if (ch === "/" && text[i + 1] === "*") {
      type = "comment"
      const close = text.indexOf("*/", i + 2)
      if (close === -1) throw new Error(`${file} has an unterminated comment`)
      end = close + 2
    } else if (ch === "\\") {
      end = i + 2
    } else if (URL_START.test(text) && !/^[ \t\r\n\f]*["']/.test(text.slice(i + 4))) {
      type = "url"
      end = i + 4
      while (end < text.length && text[end] !== ")") end += text[end] === "\\" ? 2 : 1
      if (end >= text.length) throw new Error(`${file} has an unterminated url()`)
      end += 1
    }
    yield { type, text: text.slice(i, end) }
    i = end
  }
}

/**
 * Takes out the spaces a compiled stylesheet does not need and Tailwind's minifier leaves inside var() values:
 * after a comma, and around the * and / of a calc(). Strings, url()s, comments and escapes are left alone (`.a\\, b`
 * is a class and its descendant). No declaration, fallback or vendor prefix goes, as a second minifier would do
 * (it drops -webkit-backdrop-filter, which Safari before 18 needs).
 *
 * @param {string} text
 * @returns {string}
 */
export function compactSpaces(text) {
  let out = ""
  let code = ""
  // A run of code is put back together first, so a pattern can see past the single characters runs() yields.
  const flush = () => {
    out += code.replace(/(\\[\s\S])|, +| ([*/]) (?=-?[\d.]|(?:var|calc)\()/g, (_, escape, sign) => escape ?? sign ?? ",")
    code = ""
  }
  for (const run of runs(text, "tankster.css")) {
    if (run.type === "other") {
      code += run.text
      continue
    }
    flush()
    out += run.text
  }
  flush()
  return out
}

/**
 * Removes the comments of a stylesheet, but not a comment-like text inside a quoted string or an unquoted url()
 * (a font-family of "x/*" must not swallow the rule after it).
 *
 * @param {string} text
 * @returns {string}
 */
export function stripComments(text) {
  let out = ""
  for (const run of runs(text, "fonts.css")) out += run.type === "comment" ? " " : run.text
  return out
}

/**
 * Rewrites every single-quoted string in double quotes. An apostrophe inside a double-quoted string, or an
 * escaped one outside any string, is part of a name and stays.
 *
 * @param {string} text
 * @param {string} [file] the stylesheet's name, for a parse error
 * @returns {string}
 */
export function doubleQuoted(text, file = "fonts.css") {
  let out = ""
  for (const run of runs(text, file)) {
    if (run.type !== "string" || run.text[0] !== "'") {
      out += run.text
      continue
    }
    const inner = run.text.slice(1, -1).replace(/\\[\s\S]|"/g, (part) => (part === '"' ? '\\"' : part === "\\'" ? "'" : part))
    out += `"${inner}"`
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
    faces.push(doubleQuoted(block).replace(local[0], data))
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
