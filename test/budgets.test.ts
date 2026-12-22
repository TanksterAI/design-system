// Budgets, on the built @tanksterai/css (limits in budgets.json: the first build plus 10%). The
// compiled stylesheet's gzip size, the font payload, the number of infinite animations, and the
// reduced-motion rule that has to stop all of them.
import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { gzipSync } from "node:zlib"

import { expect, test } from "vitest"

const ROOT = path.resolve(import.meta.dirname, "..")
const DIST = path.join(ROOT, "packages/css/dist")
const { limits } = JSON.parse(readFileSync(path.join(ROOT, "budgets.json"), "utf8"))
const css = readFileSync(path.join(DIST, "tankster.css"), "utf8")

/** The infinite animations a stylesheet declares (shorthands and iteration counts). */
export function infiniteAnimations(text: string): string[] {
  return Array.from(text.matchAll(/[^;{}]*\binfinite\b[^;{}]*/g), (m) => m[0].trim())
}

/** The prefers-reduced-motion: reduce blocks of a minified stylesheet. */
export function reducedMotionBlocks(text: string): string[] {
  const out: string[] = []
  let at = text.indexOf("@media (prefers-reduced-motion:reduce)")
  while (at >= 0) {
    let depth = 0
    let end = text.indexOf("{", at)
    for (; end < text.length; end++) {
      if (text[end] === "{") depth++
      else if (text[end] === "}" && --depth === 0) break
    }
    out.push(text.slice(at, end + 1))
    at = text.indexOf("@media (prefers-reduced-motion:reduce)", end)
  }
  return out
}

test("the compiled stylesheet fits its gzip budget", () => {
  const size = gzipSync(css, { level: 9 }).length
  expect(size, `tankster.css is ${size} bytes gzipped`).toBeLessThanOrEqual(limits.cssGzipBytes)
})

test("the fonts fit their budget, and the Latin pair a UK page loads fits its own", () => {
  const woff2 = readdirSync(path.join(DIST, "fonts")).filter((f) => f.endsWith(".woff2"))
  const size = (f: string) => statSync(path.join(DIST, "fonts", f)).size
  expect(woff2.reduce((a, f) => a + size(f), 0)).toBeLessThanOrEqual(limits.fontBytes)
  const latin = woff2.filter((f) => /-latin-wght-normal\.woff2$/.test(f))
  expect(latin).toHaveLength(2)
  expect(latin.reduce((a, f) => a + size(f), 0)).toBeLessThanOrEqual(limits.latinFontBytes)
})

test("infinite animations stay within budget", () => {
  const found = infiniteAnimations(css)
  expect(found.length, found.join("\n")).toBeLessThanOrEqual(limits.infiniteAnimations)
})

test("one reduced-motion rule stops every animation and transition, everywhere", () => {
  const blocks = reducedMotionBlocks(css)
  expect(blocks.length).toBeGreaterThanOrEqual(limits.reducedMotionRules.min)
  expect(blocks.length).toBeLessThanOrEqual(limits.reducedMotionRules.max)
  const rule = blocks.join("")
  for (const selector of ["*", ":before", ":after", "::backdrop"]) expect(rule).toContain(selector)
  for (const declaration of ["animation-duration:.01ms!important", "animation-iteration-count:1!important", "transition-duration:.01ms!important"]) {
    expect(rule.replace(/\s/g, "")).toContain(declaration)
  }
  // Nothing after it may re-enable motion with !important.
  const after = css.slice(css.indexOf(blocks.at(-1)!) + blocks.at(-1)!.length)
  expect(after).not.toMatch(/animation[^;{}]*!important/)
})

/** The pseudo-elements `*, :before, :after, ::backdrop` cannot reach, by every leaf rule that moves them. */
export function movingPseudoElements(text: string): string[] {
  const found = new Set<string>()
  for (const [, selectors, body] of text.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    // `animation: none` moves nothing.
    const moves = body.split(";").some((d) => /^\s*(?:transition|animation)(?:-[a-z-]+)?\s*:/.test(d) && !/:\s*none\s*$/.test(d))
    if (!moves) continue
    for (const selector of selectors.split(",")) {
      for (const m of selector.matchAll(/::[a-z-]+/g)) {
        if (!["::before", "::after", "::backdrop"].includes(m[0])) found.add(m[0])
      }
    }
  }
  return [...found].sort()
}

test("every pseudo-element that transitions or animates is in the reduced-motion rule", () => {
  const reduced = reducedMotionBlocks(css).join("")
  // Rules inside a no-preference block only run for people who did not ask for less motion.
  const free = css.replace(/@media \(prefers-reduced-motion:no-preference\)\{(?:[^{}]*\{[^{}]*\})*\}/g, "")
  const moving = movingPseudoElements(reducedMotionBlocks(free).reduce((t, b) => t.replace(b, ""), free))
  // Positive control: the Meter's fill is one, so the scan cannot pass by finding nothing.
  expect(moving).toContain("::-webkit-meter-optimum-value")
  const uncovered = moving.filter((name) => !new RegExp(`(?:^|[{},])${name}(?=[,{])`).test(reduced))
  expect(uncovered, `not stopped under prefers-reduced-motion: ${uncovered.join(", ")}`).toEqual([])
  // The Meter's sibling fills are covered too, whether or not a component moves them today.
  for (const name of ["::-webkit-meter-bar", "::-webkit-meter-optimum-value", "::-webkit-meter-suboptimum-value", "::-webkit-meter-even-less-good-value", "::-moz-meter-bar"]) {
    expect(reduced).toContain(name)
  }
})

// Motion by role: the tokens exist, sit in their bands, and nothing opts out of them.
const TOKENS = JSON.parse(readFileSync(path.join(ROOT, "packages/tokens/dist/tokens.json"), "utf8")).shared as Record<string, string>
const ms = (name: string) => {
  const m = /^([\d.]+)(ms|s)$/.exec(TOKENS[name] ?? "")
  expect(m, `${name} is missing or not a duration: ${TOKENS[name]}`).not.toBeNull()
  return Number(m![1]) * (m![2] === "s" ? 1000 : 1)
}

test("motion tokens exist for every role and stay inside their bands", () => {
  const bands: Record<string, [number, number]> = {
    "--duration-feedback": [100, 150],
    "--duration-state": [150, 300],
    "--duration-overlay": [300, 500],
    "--duration-hero": [500, 800],
  }
  for (const [name, [lo, hi]] of Object.entries(bands)) {
    expect(ms(name), name).toBeGreaterThanOrEqual(lo)
    expect(ms(name), name).toBeLessThanOrEqual(hi)
  }
  // Roles get slower as they grow.
  const order = Object.keys(bands).map(ms)
  expect(order).toEqual([...order].sort((a, b) => a - b))
  for (const name of ["feedback", "state", "overlay", "hero", "exit"]) expect(TOKENS[`--easing-${name}`], name).toMatch(/^(cubic-bezier|linear)\(/)
  const factor = Number(TOKENS["--motion-exit-factor"])
  expect(factor).toBeGreaterThan(0)
  expect(factor, "exits must be faster than entrances").toBeLessThan(1)
  expect(ms("--motion-stagger-step")).toBeGreaterThan(0)
  expect(ms("--motion-stagger-ceiling")).toBeGreaterThanOrEqual(ms("--motion-stagger-step"))
  expect(ms("--motion-stagger-ceiling"), "a stagger must not hold the last item back for long").toBeLessThanOrEqual(500)
  // The same names reach the compiled stylesheet and the Tailwind theme.
  for (const name of ["--duration-feedback", "--duration-state", "--duration-overlay", "--duration-hero", "--easing-exit", "--motion-exit-factor", "--motion-stagger-ceiling"]) {
    expect(css, name).toContain(`${name}:`)
  }
  expect(css).toMatch(/\.ease-state\{/)
  expect(css).toMatch(/\.duration-feedback\{[^}]*transition-duration:var\(--duration-feedback\)\}/)
})

test("no rule transitions `all`", () => {
  const all = css.match(/[^;{}]*\btransition(?:-property)?\s*:\s*all\b[^;{}]*/g) ?? []
  expect(all, `transition: all hides what moves:\n${all.join("\n")}`).toEqual([])
  // Positive control: the scan sees real transitions.
  expect(css).toMatch(/transition-property:/)
})

// The glass scale (theme.css): blur is reserved for the levels that sit above the page, and nothing
// blurs or saturates past the ceiling. Raise a ceiling only in a pull request that says why.
const BLUR_CEILING_PX = 24
const SATURATE_CEILING_PERCENT = 160

/** What breaks the glass scale in a stylesheet, one line each. */
function glassProblems(sheet: string): string[] {
  const out: string[] = []
  // Every definition counts, not only the first: a later rule can set a variable again. Each is a plain amount in
  // the one unit the ceiling is in, so a rem or a calc() fails rather than pass unread.
  const defined = (name: string, unit: "px" | "%", ceiling: number) => {
    const values = Array.from(sheet.matchAll(new RegExp(`(?<![\\w-])--${name}\\s*:([^;}]*)`, "g")), (m) => m[1].trim())
    if (values.length === 0) out.push(`--${name} is not defined`)
    return values.map((value) => {
      const amount = new RegExp(`^(\\d*\\.?\\d+)${unit}$`).exec(value)
      if (!amount) out.push(`--${name}: ${value} is not a plain amount in ${unit}`)
      else if (Number(amount[1]) > ceiling) out.push(`--${name}: ${value} is over ${ceiling}${unit}`)
      return amount ? Number(amount[1]) : NaN
    })
  }
  const popover = defined("glass-blur", "px", BLUR_CEILING_PX)
  const modal = defined("glass-blur-modal", "px", BLUR_CEILING_PX)
  defined("glass-saturate", "%", SATURATE_CEILING_PERCENT)
  if (Math.min(...popover) <= 0) out.push("--glass-blur does not blur")
  if (Math.min(...modal) < Math.max(...popover)) out.push("--glass-blur-modal is under --glass-blur")

  // Every backdrop-filter, prefixed or not, is `none`, one of the two glass blurs, or Tailwind's own composition,
  // whose blur utilities are read below. Anything else (a calc(), a third variable) could hide a deeper blur.
  const TAILWIND = /^(?:var\(--tw-backdrop-[a-z-]+,\)\s*)+$/
  const GLASS = /^blur\(var\(--glass-blur(?:-modal)?\)\) saturate\(var\(--glass-saturate\)\)$/
  const filters = Array.from(sheet.matchAll(/[{;]\s*(?:-webkit-)?backdrop-filter\s*:([^;}]*)/g), (m) => m[1].trim())
  if (filters.filter((value) => GLASS.test(value)).length < 4) out.push("the scan does not see both glass levels")
  for (const value of filters) if (value !== "none" && !GLASS.test(value) && !TAILWIND.test(value)) out.push(`backdrop-filter: ${value}`)
  for (const [, kind, raw] of sheet.matchAll(/--tw-backdrop-(blur|saturate)\s*:([^;}]*)/g)) {
    const value = raw.trim()
    if (value === "initial") continue
    const amount = (kind === "blur" ? /^blur\(([\d.]+)px\)$/ : /^saturate\(([\d.]+)%\)$/).exec(value)
    if (!amount || !(Number(amount[1]) <= (kind === "blur" ? BLUR_CEILING_PX : SATURATE_CEILING_PERCENT))) out.push(`--tw-backdrop-${kind}: ${value}`)
  }
  const surface = sheet.match(/\.glass-surface\{[^}]*\}/g) ?? []
  if (surface.length === 0) out.push("glass-surface is not in the stylesheet")
  for (const rule of surface) if (rule.includes("backdrop-filter")) out.push(rule)
  return out
}

test("backdrop blur and saturation stay under the glass ceiling, and only overlay levels blur", () => {
  expect(glassProblems(css)).toEqual([])
})

test.each<[string, string, string]>([
  ["a modal blur over the ceiling", "--glass-blur-modal:24px", "--glass-blur-modal:25px"],
  ["a modal blur in rem", "--glass-blur-modal:24px", "--glass-blur-modal:24rem"],
  ["a modal blur in a calc()", "--glass-blur-modal:24px", "--glass-blur-modal:calc(24px*2)"],
  ["a modal blur under the popover's", "--glass-blur-modal:24px", "--glass-blur-modal:12px"],
  ["too much saturation", "--glass-saturate:140%", "--glass-saturate:180%"],
  ["a deeper blur in the declaration", "blur(var(--glass-blur-modal))", "blur(calc(var(--glass-blur-modal)*2))"],
  ["a third variable", "blur(var(--glass-blur-modal))", "blur(var(--blur-2xl))"],
  ["a deeper Tailwind blur", "--tw-backdrop-blur:blur(3px)", "--tw-backdrop-blur:blur(40px)"],
  ["a surface that blurs", ".glass-surface{", ".glass-surface{backdrop-filter:blur(var(--glass-blur)) saturate(var(--glass-saturate));"],
])("the glass check fails %s", (_, from, to) => {
  expect(css, "the plant has something to replace").toContain(from)
  expect(glassProblems(css.replace(from, to))).not.toEqual([])
})

test("the glass check reads every definition, not only the first", () => {
  expect(glassProblems(`${css}.x{--glass-blur-modal:60px}`)).toEqual(["--glass-blur-modal: 60px is over 24px"])
  expect(glassProblems(`${css}.x{--glass-blur : 60px}`)).toContain("--glass-blur: 60px is over 24px")
  expect(glassProblems(`${css}.x{-webkit-backdrop-filter:blur(40px)}`)).toEqual(["backdrop-filter: blur(40px)"])
})
