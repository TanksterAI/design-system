// The Ember Glass contrast contract (WCAG 2.2: 4.5:1 for text, 3:1 for control edges, focus rings
// and status graphics), checked on every surface each role is actually used on. Glass is checked
// over the plain background AND over the brightest ambient glow behind it, so text never depends on
// what happens to be behind a panel.
import { readFileSync } from "node:fs"

import { describe, expect, test } from "vitest"

import { contrast, mixOklab, over, parseOklch, toRgb, type Oklch, type Rgb } from "./color"

const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8")
  .replace(/\r\n/g, "\n")
  .replace(/\/\*[\s\S]*?\*\//g, "")

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector)
  if (start === -1) throw new Error(`no ${selector} block`)
  const open = css.indexOf("{", start)
  const close = css.indexOf("}", open)
  const vars: Record<string, string> = {}
  for (const m of css.slice(open + 1, close).matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim()
  return vars
}

const THEMES = {
  dark: block(":root,\n.dark {"),
  light: block("\n.light {"),
}
const MEDIA_LIGHT = block(":root:not(.dark) {")

const TEXT = 4.5
const UI = 3

function surfaces(t: Record<string, string>) {
  const c = (name: string): Oklch => parseOklch(t[name])
  const rgb = (name: string): Rgb => toRgb(c(name)).rgb
  const bg = rgb("background")
  const glow = (name: string) => over(toRgb(c(name)).rgb, c(name).alpha, bg)
  const backdrops = [bg, glow("glow-1"), glow("glow-2")]
  const glass = backdrops.map((b) => over(rgb("glass"), c("glass").alpha, b))
  const inset = glass.map((g) => over(rgb("inset"), c("inset").alpha, g))
  const tint = (role: string, pct: number, base: Rgb[]) => base.map((b) => over(rgb(role), pct / 100, b))
  const mixed = (role: string, into: string, pctInto: number) => toRgb(mixOklab(c(role), c(into), pctInto)).rgb
  return { c, rgb, bg, backdrops, glass, inset, tint, mixed }
}

describe.each(Object.entries(THEMES))("%s theme", (_, t) => {
  const s = surfaces(t)
  const textSurfaces: [string, Rgb[]][] = [
    ["background", [s.bg]],
    ["glass", s.glass],
    ["glass-inset", s.inset],
    ["popover", [s.rgb("popover")]],
  ]
  const worst = (fg: Rgb, bgs: Rgb[]) => Math.min(...bgs.map((b) => contrast(fg, b)))

  test.each(["foreground", "muted-foreground", "brand-text", "signal", "warning", "destructive"])(
    "%s is readable on every surface",
    (role) => {
      for (const [name, bgs] of textSurfaces) {
        expect(worst(s.rgb(role), bgs), `${role} on ${name}`).toBeGreaterThanOrEqual(TEXT)
      }
    }
  )

  test("text on filled and hover surfaces", () => {
    const pairs: [string, string][] = [
      ["primary-foreground", "primary"],
      ["primary-foreground", "primary-hover"],
      ["secondary-foreground", "secondary"],
      ["accent-foreground", "accent"],
      ["foreground", "muted"],
      ["muted-foreground", "muted"],
    ]
    for (const [fg, bgRole] of pairs) {
      expect(contrast(s.rgb(fg), s.rgb(bgRole)), `${fg} on ${bgRole}`).toBeGreaterThanOrEqual(TEXT)
    }
  })

  // Every surface a tinted badge or button may sit on: the plain background, glass over the glows,
  // glass-inset and popover. Never the bare ambient glow: it only ever sits behind glass.
  const tintBases: [string, Rgb[]][] = [
    ["background", [s.bg]],
    ["glass", s.glass],
    ["glass-inset", s.inset],
    ["popover", [s.rgb("popover")]],
  ]

  test("tinted badges, buttons and alerts keep their text readable", () => {
    // Badges and the destructive button at rest: the role at 12% (color-mix … transparent 88%).
    // The destructive button on hover: 20% (transparent 80%).
    const tints: [string, number][] = [
      ["signal", 12],
      ["warning", 12],
      ["destructive", 12],
      ["destructive", 20],
    ]
    for (const [role, pct] of tints) {
      for (const [name, bases] of tintBases) {
        expect(worst(s.rgb(role), s.tint(role, pct, bases)), `${role} text on its ${pct}% tint over ${name}`).toBeGreaterThanOrEqual(TEXT)
      }
    }
    // Alerts: 8% of the role mixed into popover in OKLab, with foreground text.
    for (const role of ["signal", "warning", "destructive"]) {
      expect(contrast(s.rgb("foreground"), s.mixed(role, "popover", 92)), `foreground on the ${role} alert`).toBeGreaterThanOrEqual(TEXT)
    }
  })

  test("control edges, the on track, focus rings and status dots reach 3:1", () => {
    const ui = ["input", "primary", "ring", "signal", "muted-foreground"]
    for (const role of ui) {
      for (const [name, bgs] of [["background", [s.bg]], ["glass", s.glass], ["glass-inset", s.inset]] as [string, Rgb[]][]) {
        expect(worst(s.rgb(role), bgs), `${role} against ${name}`).toBeGreaterThanOrEqual(UI)
      }
    }
  })

  test("every token is an OKLCH colour inside the sRGB gamut", () => {
    for (const [name, value] of Object.entries(t)) {
      expect(value.startsWith("oklch("), `--${name} must be oklch(), got ${value}`).toBe(true)
      expect(toRgb(parseOklch(value)).inGamut, `--${name} ${value}`).toBe(true)
    }
  })
})

test("the light theme is the same under prefers-color-scheme and under .light", () => {
  expect(MEDIA_LIGHT).toEqual(THEMES.light)
})

test("both themes define the same roles", () => {
  expect(Object.keys(THEMES.light).sort()).toEqual(Object.keys(THEMES.dark).sort())
})
