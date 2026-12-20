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

// The glass scale (theme.css): blur is reserved for the levels that sit above the page, and nothing
// blurs or saturates past the ceiling. Raise a ceiling only in a pull request that says why.
const BLUR_CEILING_PX = 24
const SATURATE_CEILING_PERCENT = 160

test("backdrop blur and saturation stay under the glass ceiling, and only overlay levels blur", () => {
  const vars = (name: string) => Number(new RegExp(`--${name}:\\s*([\\d.]+)(?:px|%)?`).exec(css)?.[1])
  const blur = { popover: vars("glass-blur"), modal: vars("glass-blur-modal") }
  const saturate = vars("glass-saturate") // written as a percentage (140%)
  expect(blur.popover, "--glass-blur").toBeGreaterThan(0)
  expect(blur.modal, "--glass-blur-modal").toBeGreaterThanOrEqual(blur.popover)
  expect(blur.modal, "--glass-blur-modal").toBeLessThanOrEqual(BLUR_CEILING_PX)
  expect(saturate, "--glass-saturate").toBeLessThanOrEqual(SATURATE_CEILING_PERCENT)

  // Every backdrop-filter in the stylesheet: a literal blur is under the ceiling, and a variable is one of
  // the two glass blurs. The surface level has none, and the rules that switch it off say none.
  const filters = Array.from(css.matchAll(/(?<!-webkit-)backdrop-filter:([^;}]*)/g), (m) => m[1].trim())
  expect(filters.length).toBeGreaterThan(0)
  for (const value of filters) {
    if (value === "none") continue
    for (const [, arg] of value.matchAll(/blur\((var\(--[\w-]+\)|[\w.]+)\)/g)) {
      const px = /^([\d.]+)px$/.exec(arg)
      if (px) expect(Number(px[1]), value).toBeLessThanOrEqual(BLUR_CEILING_PX)
      else expect(arg, value).toMatch(/^var\(--glass-blur(?:-modal)?\)$/)
    }
  }
  const surface = /\.glass-surface\{[^}]*\}/g
  for (const rule of css.match(surface) ?? []) expect(rule, rule).not.toMatch(/backdrop-filter:\s*blur/)
  expect(css.match(surface), "glass-surface is in the stylesheet").not.toBeNull()
})
