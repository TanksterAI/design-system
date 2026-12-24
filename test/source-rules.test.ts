// The design system's invariants, checked on the source so a regression fails CI rather than review:
// colours come only from the tokens (@tanksterai/tokens), and components, stories and recipe templates
// never use inline styles (pages that use them ship a nonce-only Content Security Policy, which blocks
// style attributes).
import { readFileSync, readdirSync, statSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

const ROOT = path.resolve(import.meta.dirname, "..")
const REACT = path.join(ROOT, "packages/react/src")
const STORIES = path.join(ROOT, "stories")
const CSS = path.join(ROOT, "packages/css/src")

function filesUnder(dir: string, pattern: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    return statSync(full).isDirectory() ? filesUnder(full, pattern) : pattern.test(name) ? [full] : []
  })
}

const rel = (file: string) => path.relative(ROOT, file)

const COLOUR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i
const HEX = /#[0-9a-f]{3,8}\b/i
const PALETTE =
  "black|white|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose"
const PALETTE_CLASS = new RegExp(
  `\\b(?:bg|text|border(?:-[trblxyse])?|ring|ring-offset|outline|fill|stroke|from|via|to|shadow|decoration|accent|caret|divide|placeholder|inset-ring)-(?:${PALETTE})(?:-\\d{2,3})?(?:\\/\\d+)?\\b`,
)
const ARBITRARY_COLOUR = /-\[(?:#|rgb|hsl|oklch|oklab|color\()/i
// A named colour anywhere inside an arbitrary value: bg-[red], shadow-[0_0_4px_white].
// Bounded by non-letters, since Tailwind writes spaces as underscores (a word character).
const ARBITRARY_NAMED = new RegExp(`\\[[^\\]\\s]*(?<![a-z])(?:${PALETTE}|silver|maroon|navy|olive|aqua)(?![a-z])[^\\]\\s]*\\]`, "i")
// CSS named colours most likely to slip in. System colours (Canvas, CanvasText…) are allowed, but
// only inside forced-colors blocks, which are stripped before this check.
const NAMED = new RegExp(`:\\s*(?:[^;]*\\s)?(?:${PALETTE}|silver|maroon|navy|olive|aqua|lime)\\s*(?:;|\\))`, "i")
const SYSTEM = /\b(?:Canvas|CanvasText|LinkText|VisitedText|ActiveText|ButtonFace|ButtonText|ButtonBorder|Field|FieldText|Highlight|HighlightText|SelectedItem|SelectedItemText|Mark|MarkText|GrayText|AccentColor|AccentColorText)\b/

function stripCssComments(css: string) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "")
}

/** Removes every `@media (forced-colors: active) { … }` block, matching braces. */
function stripForcedColours(css: string) {
  let out = css
  for (;;) {
    const start = out.search(/@media\s*\(\s*forced-colors:\s*active\s*\)\s*\{/)
    if (start < 0) return out
    let depth = 0
    let end = out.indexOf("{", start)
    for (; end < out.length; end++) {
      if (out[end] === "{") depth++
      else if (out[end] === "}" && --depth === 0) break
    }
    out = out.slice(0, start) + out.slice(end + 1)
  }
}

describe("colours come only from the tokens", () => {
  const css = filesUnder(CSS, /\.css$/)

  test.each(css.map((f) => [rel(f), f]))("%s has no raw colour values", (_name, file) => {
    const source = stripForcedColours(stripCssComments(readFileSync(file, "utf8")))
    const lines = source.split("\n")
    for (const [i, line] of lines.entries()) {
      expect(HEX.test(line), `line ${i + 1}: ${line.trim()}`).toBe(false)
      expect(COLOUR_FUNCTION.test(line), `line ${i + 1}: ${line.trim()}`).toBe(false)
      expect(NAMED.test(line), `line ${i + 1}: ${line.trim()}`).toBe(false)
      expect(SYSTEM.test(line), `line ${i + 1}: system colour outside forced-colors: ${line.trim()}`).toBe(false)
    }
  })

  const tsx = [...filesUnder(REACT, /\.tsx?$/), ...filesUnder(STORIES, /\.tsx?$/)]
  const components = tsx.filter((f) => !/\.stories\.tsx?$/.test(f))

  test.each(tsx.map((f) => [rel(f), f]))("%s uses colour roles, not palette colours", (_name, file) => {
    const source = readFileSync(file, "utf8")
    for (const [i, line] of source.split("\n").entries()) {
      expect(PALETTE_CLASS.test(line), `line ${i + 1}: ${line.trim()}`).toBe(false)
      expect(ARBITRARY_COLOUR.test(line), `line ${i + 1}: ${line.trim()}`).toBe(false)
      expect(ARBITRARY_NAMED.test(line), `line ${i + 1}: ${line.trim()}`).toBe(false)
      expect(HEX.test(line), `line ${i + 1}: ${line.trim()}`).toBe(false)
      expect(COLOUR_FUNCTION.test(line), `line ${i + 1}: ${line.trim()}`).toBe(false)
    }
  })

  test.each(tsx.map((f) => [rel(f), f]))("%s sets no inline styles", (_name, file) => {
    expect(readFileSync(file, "utf8")).not.toMatch(/\bstyle\s*=\s*\{/)
  })

  const templates = filesUnder(path.join(CSS, "recipes"), /\.(html|json)$/)

  // test.each over an empty list runs nothing and passes: a moved directory or a changed extension
  // must fail here instead of silently switching the rules off.
  test("every rule has files to check", () => {
    expect(css.length, "CSS sources").toBeGreaterThan(0)
    expect(tsx.length, "component and story sources").toBeGreaterThan(10)
    expect(components.length, "component sources").toBeGreaterThan(10)
    expect(templates.length, "recipe templates").toBeGreaterThan(0)
  })

  test.each(templates.map((f) => [rel(f), f]))("%s has no inline styles or raw colours", (_name, file) => {
    const source = readFileSync(file, "utf8")
    expect(source).not.toMatch(/\sstyle\s*=/)
    expect(HEX.test(source.replace(/#x?[0-9]+;/g, ""))).toBe(false)
    expect(COLOUR_FUNCTION.test(source)).toBe(false)
  })

  test("library files import each other with explicit extensions, never through the @/ alias", () => {
    for (const file of components.filter((f) => f.startsWith(REACT))) {
      for (const [, spec] of readFileSync(file, "utf8").matchAll(/from\s+"([^"]+)"/g)) {
        expect(spec.startsWith("@/"), `${rel(file)}: ${spec}`).toBe(false)
        if (spec.startsWith(".")) expect(spec, `${rel(file)}: ${spec}`).toMatch(/\.tsx?$/)
      }
    }
  })

  // OKLCH interpolates hue, and the achromatic light popover (hue 0) turned mint tints pink.
  test.each([...css, ...components].map((f) => [rel(f), f]))("%s mixes colours in OKLab, not OKLCH", (_name, file) => {
    expect(readFileSync(file, "utf8")).not.toMatch(/color-mix\(\s*in[\s_]+oklch/)
  })

  test("focus rings and outlines are the full ring role: a faded one fails 3:1 on light", () => {
    // The contrast contract proves the `ring` role reaches 3:1, so a ring or outline drawn from it at
    // partial strength is not what was proved (at 40% it measured 1.9:1 on the light theme). The one deprecated alias is below.
    const FADED = /(?:focus|focus-visible|focus-within):(?:ring|outline)-(?:ring\/\d|\[color-mix\(in_oklab,var\(--ring\),transparent)|(?:^|[\s"'`])outline-ring\/\d/
    // The stylesheet and recipe sources too: a ring role at partial strength in a focus rule or an outline colour.
    const FADED_CSS = /:focus(?:-visible|-within)?[^{]*\{[^}]*(?:color-mix\([^)]*var\(--ring\)[^)]*transparent|ring\/\d)|(?:^|[\s:])outline-ring\/\d/
    // The width and the colour can be separate classes, on separate lines: `focus-visible:ring-3 ring-ring/40`
    // draws the same faded ring. So a source that gives any focus state a ring width may not name a faded ring.
    const FOCUS_WIDTH = /focus(?:-visible|-within)?\]?:ring-(?:\d|\[\d)/
    const FADED_RING = /(?<![\w-])ring-(?:ring\/\d|\[color-mix\(in_oklab,var\(--ring\),transparent)/
    const faded = (source: string) => FADED.test(source) || (FOCUS_WIDTH.test(source) && FADED_RING.test(source))
    const offenders = filesUnder(REACT, /\.(tsx|ts)$/).flatMap((file) => {
      const source = readFileSync(file, "utf8")
      if (!faded(source)) return []
      return source.split("\n").flatMap((line, i) => (FADED.test(line) || FADED_RING.test(line) ? [`${rel(file)}:${i + 1}`] : []))
    })
    const cssOffenders = [...filesUnder(CSS, /\.css$/), ...filesUnder(path.join(CSS, "recipes"), /\.(html|json)$/)].flatMap((file) => {
      // One line only: tankster.css still emits the input halo 1.10.0 shipped (removing a class is breaking). No
      // component may use it: the scan of the React sources above has no such exception.
      const source = readFileSync(file, "utf8").replace('@source inline("focus-visible:ring-[color-mix(in_oklab,var(--ring),transparent_60%)]");', "")
      return faded(source.replace(/\s+/g, " ")) || FADED_CSS.test(source.replace(/\s+/g, " ")) ? [rel(file)] : []
    })
    expect(offenders).toEqual([])
    expect(cssOffenders).toEqual([])
    // The rule catches the forms it is meant to.
    for (const bad of ["focus-visible:ring-ring/40", "focus:ring-ring/50", "focus-within:ring-ring/30", "focus-visible:ring-[color-mix(in_oklab,var(--ring),transparent_60%)]", "@apply border-border outline-ring/50;", "focus-visible:outline-ring/50"]) expect(FADED.test(bad), bad).toBe(true)
    for (const ok of ["focus-visible:ring-ring", "ring-ring/40", "focus-visible:ring-[3px]", "@apply border-border outline-ring;"]) expect(FADED.test(ok), ok).toBe(false)
    for (const bad of ["focus-visible:ring-3 ring-ring/40", '"focus-visible:ring-[3px]",\n  "ring-[color-mix(in_oklab,var(--ring),transparent_60%)]"', "has-[:focus-visible]:ring-3 ring-ring/50"]) expect(faded(bad), bad).toBe(true)
    for (const ok of ["ring-ring/40", "focus-visible:ring-3 focus-visible:ring-ring", "focus-visible:ring-3 ring-ring"]) expect(faded(ok), ok).toBe(false)
    expect(FADED_CSS.test("a:focus-visible { box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 40%, transparent) }")).toBe(true)
    expect(FADED_CSS.test("a:focus-visible { box-shadow: 0 0 0 3px var(--ring) }")).toBe(false)
    expect(FADED_CSS.test("  @apply border-border outline-ring/50;")).toBe(true)
  })

  test("the checks catch what they are meant to catch", () => {
    expect(PALETTE_CLASS.test('className="bg-black/50"')).toBe(true)
    expect(PALETTE_CLASS.test('className="text-red-500"')).toBe(true)
    expect(PALETTE_CLASS.test('className="border-t-white"')).toBe(true)
    expect(PALETTE_CLASS.test('className="bg-primary text-muted-foreground"')).toBe(false)
    expect(ARBITRARY_COLOUR.test('className="bg-[#fff]"')).toBe(true)
    expect(ARBITRARY_NAMED.test('className="bg-[red]"')).toBe(true)
    expect(ARBITRARY_NAMED.test('className="shadow-[0_0_4px_white]"')).toBe(true)
    expect(ARBITRARY_NAMED.test('className="bg-[color-mix(in_oklab,var(--warning),transparent_45%)]"')).toBe(false)
    expect(HEX.test("color: #ff8800;")).toBe(true)
    expect(COLOUR_FUNCTION.test("color: oklch(0.5 0.1 40);")).toBe(true)
    expect(COLOUR_FUNCTION.test("color-mix(in oklch, var(--x) 10%, transparent)")).toBe(false)
    expect(NAMED.test("  background: white;")).toBe(true)
    expect(NAMED.test("  border: 1px solid black;")).toBe(true)
    expect(NAMED.test("  background: var(--popover);")).toBe(false)
    expect(stripForcedColours("a{} @media (forced-colors: active) { b { c: Canvas; } } d{}")).toBe("a{}  d{}")
  })
})

// The glass scale (theme.css): every level keeps the same four fallbacks, so a level cannot be added
// that stays translucent or blurred where transparency is unwanted or unsupported.
describe("every glass level keeps its four fallbacks", () => {
  const theme = stripCssComments(readFileSync(path.join(CSS, "theme.css"), "utf8"))
  const body = (name: string) => {
    const start = theme.indexOf(`@utility ${name} {`)
    expect(start, `@utility ${name}`).toBeGreaterThanOrEqual(0)
    let depth = 0
    let end = theme.indexOf("{", start)
    for (; end < theme.length; end++) {
      if (theme[end] === "{") depth++
      else if (theme[end] === "}" && --depth === 0) break
    }
    return theme.slice(start, end + 1)
  }

  test.each(["glass-surface", "glass", "glass-modal"])("%s", (level) => {
    const rule = body(level)
    /** The declarations of one fallback, whole: each turns the level opaque by itself. */
    const fallback = (condition: string) => {
      const at = rule.indexOf(`${condition} {`)
      expect(at, condition).toBeGreaterThan(0)
      return rule.slice(at + condition.length, rule.indexOf("}", at))
    }
    const unsupported = fallback("@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))")
    const media = ["prefers-reduced-transparency: reduce", "prefers-contrast: more", "forced-colors: active"].map((q) => fallback(`@media (${q})`))
    for (const body of [unsupported, media[0], media[1]]) expect(body).toContain("background-color: var(--popover);")
    expect(media[2]).toContain("background-color: Canvas;")
    expect(media[2]).toContain("border-color: CanvasText;")
    // A level that blurs stops blurring in each of the three, with the prefix and without it.
    if (level === "glass-surface") return
    for (const body of media) {
      expect(body).toMatch(/^\s*-webkit-backdrop-filter: none;$/m)
      expect(body).toMatch(/^\s*backdrop-filter: none;$/m)
    }
  })

  test("the surface level never blurs", () => {
    expect(body("glass-surface")).not.toMatch(/^\s*(?:-webkit-)?backdrop-filter:/m)
  })
})
