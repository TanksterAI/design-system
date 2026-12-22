// The page assets that come from the design system's own sources, so nothing here is drawn or
// coloured twice:
//   FAVICON        the file in the logo kit (src/brand) that dist/favicon.svg is a copy of: the approved
//                  lightning T, whole and scaled, never redrawn or recoloured here.
//   markFile()     the Tankster UI mark as a file of its own, exactly as the Mark component renders it
//                  (components/tankster/mark.tsx is its one source), filled from the built tokens and
//                  following the system theme. For the design-system page (scripts/design-artifact.mjs).
//   themeColors()  the background role in both themes, as sRGB hex, for <meta name="theme-color">
//                  (the browser's own toolbar, which is not CSS and may not understand oklch()).

/**
 * The built tokens.json, as far as these helpers read it.
 * @typedef {{ themes: Record<"dark" | "light", Record<string, string>> }} Tokens
 */

/** The logo kit's file that is the favicon, under src/brand. */
export const FAVICON = "svg/master/small/small-32.svg"

/** The shapes the mark's file can redraw. Any other element in the mark fails the build. */
const SHAPES = ["path", "rect", "circle", "ellipse", "polygon"]
/** The attributes that carry a shape's geometry, copied as they are. */
const GEOMETRY = ["d", "x", "y", "width", "height", "rx", "ry", "cx", "cy", "r", "points"]
/** The <svg> attributes that do not change what is drawn (viewBox is read separately). */
const SVG_ATTRIBUTES = ["xmlns", "viewBox", "role", "focusable", "class"]

/**
 * Every attribute of one tag, by name, matched only where a name starts (after whitespace), so
 * `stroke-width` is never read as `width`. Fails on anything that is not `name` or `name="value"`.
 * @param {string} attrs the text between the tag name and its closing `>` or `/>`
 * @param {string} tag for the error message
 * @returns {Map<string, string>}
 */
export function attributes(attrs, tag) {
  /** @type {Map<string, string>} */
  const found = new Map()
  const rest = attrs.replace(/\/\s*$/, "").replace(/(?<=^|\s)([A-Za-z_:][\w:.-]*)(?:="([^"]*)")?(?=\s|$)/g, (_, name, value = "") => {
    if (found.has(name)) throw new Error(`mark: <${tag}> has ${name} twice`)
    found.set(name, value)
    return ""
  })
  if (rest.trim()) throw new Error(`mark: cannot read the attributes of <${tag}>: ${rest.trim()}`)
  return found
}

/**
 * The first `<svg data-slot="mark">` in some server markup, or undefined.
 * @param {string} html
 * @returns {string | undefined}
 */
export function markSvg(html) {
  return /<svg\b[^>]*\sdata-slot="mark"[^>]*>[\s\S]*?<\/svg>/.exec(html)?.[0]
}

/**
 * An `oklch(L C h)` or `oklch(L C h / a)` token as sRGB hex (alpha dropped, clamped to the gamut).
 * Fails on anything else, so a value is checked before it is written anywhere.
 * @param {string} value
 * @returns {string}
 */
export function oklchToHex(value) {
  const m = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*[\d.]+\s*)?\)$/.exec(value)
  if (!m) throw new Error(`not an oklch() colour: ${value}`)
  const [L, C, h] = m.slice(1).map(Number)
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear = [
    4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
  ]
  /** @param {number} x */
  const encode = (x) => {
    const c = Math.min(1, Math.max(0, x))
    return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055) * 255)
  }
  return `#${linear.map((x) => encode(x).toString(16).padStart(2, "0")).join("")}`
}

/**
 * A role's fill in one theme, as sRGB hex: every browser renders a hex fill in an SVG file, not all
 * of them oklch(). Fails on a role the tokens do not have and on a translucent one (hex would drop
 * its alpha, so the file would not look like the Mark).
 * @param {Tokens} tokens
 * @param {"dark" | "light"} theme
 * @param {string} role
 * @returns {string}
 */
function fill(tokens, theme, role) {
  const value = tokens.themes[theme][`--${role}`]
  if (!value) throw new Error(`mark: the ${theme} tokens have no --${role}`)
  if (value.includes("/")) throw new Error(`mark: --${role} is translucent in the ${theme} theme (${value})`)
  return oklchToHex(value)
}

/**
 * An SVG file from the Mark's markup and the built tokens.json. Every shape keeps its geometry;
 * its fill is the role its first plain `fill-<role>` class names, as sRGB hex for each theme. Fails
 * closed on an element or attribute it does not know (rather than drop something the Mark draws), a
 * shape with no such class, a role the tokens do not have, or anything that would load from elsewhere.
 * @param {string | undefined} mark
 * @param {Tokens} tokens
 * @returns {string}
 */
export function markFile(mark, tokens) {
  if (!mark) throw new Error('mark: no <svg data-slot="mark"> in the rendered stories')
  /** @type {string[]} */
  const roles = []
  /** @type {string[]} */
  const shapes = []
  let viewBox = ""
  let depth = 0
  for (const [, closing, tag, attrs, selfClosing] of mark.matchAll(/<(\/?)([A-Za-z][\w:-]*)([^>]*?)(\/?)>/g)) {
    if (closing) {
      depth--
      continue
    }
    const found = attributes(attrs, tag)
    if (!selfClosing) depth++
    if (tag === "svg") {
      if (depth !== 1) throw new Error("mark: an <svg> inside the mark")
      for (const name of found.keys()) {
        if (!SVG_ATTRIBUTES.includes(name) && !/^(data|aria)-/.test(name)) throw new Error(`mark: the mark's <svg> has ${name}, which the file cannot copy`)
      }
      viewBox = found.get("viewBox") ?? ""
      continue
    }
    if (!SHAPES.includes(tag)) throw new Error(`mark: the mark has a <${tag}>, which the file cannot draw`)
    if (depth !== (selfClosing ? 1 : 2)) throw new Error(`mark: the <${tag}> in the mark is not a direct child of <svg>`)
    for (const name of found.keys()) {
      // data-* attributes only switch the Mark's classes (data-live); the class names the fill.
      if (!GEOMETRY.includes(name) && name !== "class" && !name.startsWith("data-")) {
        throw new Error(`mark: a <${tag}> in the mark has ${name}, which the file cannot copy`)
      }
    }
    const role = (found.get("class") ?? "").split(/\s+/).find((c) => /^fill-[a-z-]+$/.test(c))?.slice(5)
    if (!role) throw new Error(`mark: a <${tag}> in the mark has no fill-<role> class`)
    for (const theme of /** @type {const} */ (["dark", "light"])) fill(tokens, theme, role)
    if (!roles.includes(role)) roles.push(role)
    const geometry = GEOMETRY.filter((name) => found.has(name)).map((name) => `${name}="${found.get(name)}"`)
    shapes.push(`<${tag} class="${role}" ${geometry.join(" ")}/>`)
  }
  if (!/^[\d.\s-]+$/.test(viewBox)) throw new Error("mark: the mark has no viewBox")
  if (!shapes.length) throw new Error("mark: the mark has no shapes")
  /** @param {"dark" | "light"} theme */
  const rules = (theme) => roles.map((role) => `.${role}{fill:${fill(tokens, theme, role)}}`).join("")
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><style>${rules("dark")}@media (prefers-color-scheme:light){${rules("light")}}</style>${shapes.join("")}</svg>\n`
  if (/url\(|href=|<script|@import/i.test(svg)) throw new Error("mark: it would load or run something")
  return svg
}

/**
 * The page background in each theme, for <meta name="theme-color">.
 * @param {Tokens} tokens
 * @returns {{ dark: string, light: string }}
 */
export function themeColors(tokens) {
  return { dark: oklchToHex(tokens.themes.dark["--background"]), light: oklchToHex(tokens.themes.light["--background"]) }
}
