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
    expect(rule, "no backdrop-filter").toContain("@supports not ((backdrop-filter: blur(1px))")
    expect(rule, "reduced transparency").toContain("@media (prefers-reduced-transparency: reduce)")
    expect(rule, "more contrast").toContain("@media (prefers-contrast: more)")
    expect(rule, "forced colours").toContain("@media (forced-colors: active)")
    // Each fallback sits on the opaque popover, or on Canvas in forced colours; none keeps a blur.
    const fallbacks = rule.slice(rule.indexOf("@supports"))
    expect(fallbacks).not.toMatch(/^\s*(?:-webkit-)?backdrop-filter:\s*blur/m)
    expect(fallbacks).toMatch(/background-color: var\(--popover\)/)
    expect(fallbacks).toMatch(/background-color: Canvas/)
    if (level !== "glass-surface") expect(fallbacks).toContain("backdrop-filter: none")
  })

  test("the surface level never blurs", () => {
    expect(body("glass-surface")).not.toMatch(/^\s*(?:-webkit-)?backdrop-filter:/m)
  })
})
