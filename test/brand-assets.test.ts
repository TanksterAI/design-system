// The favicon and the toolbar colours come from the design system's own sources (the Mark and the
// tokens), and the head recipes use them. Unit tests on scripts/brand-assets.mjs, then the built dist/.
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

import { faviconSvg, markSvg, oklchToHex, themeColors } from "../packages/css/scripts/brand-assets.mjs"

const ROOT = path.resolve(import.meta.dirname, "..")
const DIST = path.join(ROOT, "packages/css/dist")
const tokens = JSON.parse(readFileSync(path.join(ROOT, "packages/tokens/dist/tokens.json"), "utf8"))
const MARK =
  '<svg data-slot="mark" viewBox="0 0 100 100" aria-hidden="true" class="size-6"><path d="M1 2Z" class="fill-muted-foreground"></path><rect x="43" y="0" width="14" height="14" rx="3" data-live="true" class="fill-signal data-[live=false]:fill-muted-foreground"></rect></svg>'

describe("brand-assets", () => {
  test("oklchToHex converts sRGB primaries and greys, alpha dropped", () => {
    expect(oklchToHex("oklch(1 0 0)")).toBe("#ffffff")
    expect(oklchToHex("oklch(0 0 0)")).toBe("#000000")
    expect(oklchToHex("oklch(0.627955 0.257683 29.2339)")).toBe("#ff0000")
    expect(oklchToHex("oklch(1 0 0 / 0.5)")).toBe("#ffffff")
    expect(() => oklchToHex("#123456")).toThrow(/not an oklch/)
  })

  test("the favicon keeps the mark's geometry and fills each shape from its role, per theme", () => {
    const svg = faviconSvg(markSvg(`<p>before</p>${MARK}`), tokens)
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">')).toBe(true)
    expect(svg).toContain('<path class="muted-foreground" d="M1 2Z"/>')
    expect(svg).toContain('<rect class="signal" x="43" y="0" width="14" height="14" rx="3"/>')
    expect(svg).toContain(`.signal{fill:${tokens.themes.dark["--signal"]}}`)
    expect(svg).toContain(`@media (prefers-color-scheme:light){.muted-foreground{fill:${tokens.themes.light["--muted-foreground"]}}`)
    expect(svg).not.toMatch(/data-|aria-|size-6/)
  })

  test("the favicon fails closed", () => {
    expect(() => faviconSvg(markSvg("<p>no mark</p>"), tokens)).toThrow(/no <svg data-slot="mark">/)
    expect(() => faviconSvg(MARK.replace('class="fill-muted-foreground"', 'class="x"'), tokens)).toThrow(/no fill-<role> class/)
    expect(() => faviconSvg(MARK.replace("fill-signal", "fill-nope"), tokens)).toThrow(/have no --nope/)
  })

  test("theme colours are the background role in each theme", () => {
    expect(themeColors(tokens)).toEqual({ dark: oklchToHex(tokens.themes.dark["--background"]), light: oklchToHex(tokens.themes.light["--background"]) })
  })
})

describe("the built package", () => {
  test("ships favicon.svg, from the Mark and the tokens, loading nothing", () => {
    const file = path.join(DIST, "favicon.svg")
    expect(existsSync(file)).toBe(true)
    const svg = readFileSync(file, "utf8")
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 100 100">/)
    for (const role of ["primary", "signal"]) expect(svg, role).toContain(`.${role}{fill:${tokens.themes.dark[`--${role}`]}}`)
    expect(svg).not.toMatch(/url\(|href=|<script|@import/i)
  })

  test.each(["head-private.html", "head-public.html"])("%s links the favicon and sets theme-color for both themes", (file) => {
    const head = readFileSync(path.join(DIST, "recipes", file), "utf8")
    const colours = themeColors(tokens)
    expect(head).toContain('<link rel="icon" href="{{assets}}/favicon.svg" type="image/svg+xml">')
    expect(head).toContain(`<meta name="theme-color" content="${colours.light}" media="(prefers-color-scheme: light)">`)
    expect(head).toContain(`<meta name="theme-color" content="${colours.dark}">`)
    expect(head).not.toContain("{{theme-color")
  })
})
