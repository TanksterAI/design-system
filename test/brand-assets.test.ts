// The favicon is the logo kit's lightning T; the toolbar colours and the mark's own file come from the
// tokens and the Mark. The head recipes use them. Unit tests on scripts/brand-assets.mjs, then the built dist/.
import { readFileSync } from "node:fs"
import path from "node:path"

import { createElement } from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, test } from "vitest"

import { Mark } from "@tanksterai/react"

import { attributes, FAVICON, markFile, markSvg, oklchToHex, themeColors } from "../packages/css/scripts/brand-assets.mjs"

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

  test("the mark's file keeps its geometry and fills each shape from its role, per theme", () => {
    const svg = markFile(markSvg(`<p>before</p>${MARK}`), tokens)
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">')).toBe(true)
    expect(svg).toContain('<path class="muted-foreground" d="M1 2Z"/>')
    expect(svg).toContain('<rect class="signal" x="43" y="0" width="14" height="14" rx="3"/>')
    // Fills are sRGB hex, which every browser draws in an SVG file; oklch() is not.
    expect(svg).toContain(`.signal{fill:${oklchToHex(tokens.themes.dark["--signal"])}}`)
    expect(svg).toContain(`@media (prefers-color-scheme:light){.muted-foreground{fill:${oklchToHex(tokens.themes.light["--muted-foreground"])}}`)
    expect(svg).not.toMatch(/oklch|data-|aria-|size-6/)
  })

  test("attributes are matched only where a name starts, so stroke-width is not width", () => {
    expect(Object.fromEntries(attributes(' stroke-width="2" width="14" data-live="true" hidden', "rect"))).toEqual({
      "stroke-width": "2",
      width: "14",
      "data-live": "true",
      hidden: "",
    })
    expect(() => attributes(' width="1" width="2"', "rect")).toThrow(/width twice/)
    expect(() => attributes(" width='1'", "rect")).toThrow(/cannot read the attributes/)
  })

  test("the mark's file fails on any element or attribute it cannot copy, rather than drop it", () => {
    const withRect = (attrs: string) => MARK.replace('<rect x="43"', `<rect ${attrs} x="43"`)
    // Before, stroke-width was read as width and the stroke itself was silently dropped.
    expect(() => markFile(withRect('stroke-width="2"'), tokens)).toThrow(/<rect> in the mark has stroke-width/)
    for (const attrs of ['transform="rotate(45)"', 'fill="red"', 'style="fill:red"', 'opacity="0.5"']) {
      expect(() => markFile(withRect(attrs), tokens), attrs).toThrow(/which the file cannot copy/)
    }
    expect(() => markFile(MARK.replace("<path", '<image href="x.png"></image><path'), tokens)).toThrow(/a <image>, which the file cannot draw/)
    expect(() => markFile(MARK.replace("<path", "<g><path").replace("</path>", "</path></g>"), tokens)).toThrow(/a <g>/)
    expect(() => markFile(MARK.replace('viewBox="0 0 100 100"', 'viewBox="0 0 100 100" transform="scale(2)"'), tokens)).toThrow(/<svg> has transform/)
    // Circles, ellipses and polygons are shapes it can draw.
    const circle = markFile(MARK.replace("<path", '<circle cx="5" cy="5" r="4" class="fill-primary"></circle><path'), tokens)
    expect(circle).toContain('<circle class="primary" cx="5" cy="5" r="4"/>')
  })

  test("the mark's file fails closed", () => {
    expect(() => markFile(markSvg("<p>no mark</p>"), tokens)).toThrow(/no <svg data-slot="mark">/)
    expect(() => markFile(MARK.replace('class="fill-muted-foreground"', 'class="x"'), tokens)).toThrow(/no fill-<role> class/)
    expect(() => markFile(MARK.replace("fill-signal", "fill-nope"), tokens)).toThrow(/have no --nope/)
    // A translucent role would lose its alpha as hex, so the file would not look like the Mark.
    expect(() => markFile(MARK.replace("fill-signal", "fill-glass"), tokens)).toThrow(/--glass is translucent/)
    expect(() => markFile(MARK.replace('viewBox="0 0 100 100" ', ""), tokens)).toThrow(/no viewBox/)
  })

  test("theme colours are the background role in each theme", () => {
    expect(themeColors(tokens)).toEqual({ dark: oklchToHex(tokens.themes.dark["--background"]), light: oklchToHex(tokens.themes.light["--background"]) })
  })
})

describe("the built package", () => {
  const favicon = readFileSync(path.join(DIST, "favicon.svg"), "utf8")
  const mark = markFile(markSvg(renderToString(createElement(Mark))), tokens)

  test("ships favicon.svg, exported, loading nothing", () => {
    const pkg = JSON.parse(readFileSync(path.join(ROOT, "packages/css/package.json"), "utf8"))
    expect(pkg.exports["./favicon.svg"]).toBe("./dist/favicon.svg")
    expect(favicon).not.toMatch(/href=|<script|<style|@import|oklch/i)
    // Its one reference is its own gradient.
    for (const [, id] of favicon.matchAll(/url\(([^)]*)\)/g)) expect(favicon).toContain(`id="${id.slice(1)}"`)
  })

  test("the favicon is the approved lightning T of the logo kit, byte for byte, never redrawn", () => {
    expect(favicon).toBe(readFileSync(path.join(ROOT, "packages/css/src/brand", FAVICON), "utf8"))
    // The whole outline of the full-size mark, with its three spikes: the same path, scaled by the canvas.
    const outline = (svg: string) => /<path d="([^"]+)"/.exec(svg)?.[1]
    expect(outline(favicon)).toBe(outline(readFileSync(path.join(DIST, "brand/svg/master/mark.svg"), "utf8")))
    expect(favicon).toContain('aria-label="Tankster AI"')
  })

  test("the mark's file is the same however the Mark is rendered", () => {
    expect(mark).toBe(markFile(markSvg(renderToString(createElement(Mark, { live: false, title: "Tankster AI" }))), tokens))
    expect(mark).not.toMatch(/url\(|href=|<script|@import|oklch/i)
  })

  test("draws the same shapes, in the same order, as mark.tsx", () => {
    // Read from the component's source, so a change to the Mark that the build did not pick up fails.
    const source = readFileSync(path.join(ROOT, "packages/react/src/components/tankster/mark.tsx"), "utf8")
    const GEOMETRY = ["d", "x", "y", "width", "height", "rx", "ry", "cx", "cy", "r", "points"]
    const fromSource = Array.from(source.matchAll(/<(path|rect|circle|ellipse|polygon)\b([^>]*?)\/>/g), ([, tag, attrs]) => {
      const role = /className="([^"]*)"/.exec(attrs)?.[1].split(/\s+/).find((c) => /^fill-[a-z-]+$/.test(c))?.slice(5)
      const geometry = GEOMETRY.flatMap((name) => {
        const value = new RegExp(`(?<=\\s)${name}="([^"]*)"`).exec(attrs)?.[1]
        return value === undefined ? [] : [`${name}="${value}"`]
      })
      return `<${tag} class="${role}" ${geometry.join(" ")}/>`
    })
    expect(fromSource).toHaveLength(3)
    expect(Array.from(mark.matchAll(/<(?:path|rect|circle|ellipse|polygon)\b[^>]*\/>/g), (m) => m[0])).toEqual(fromSource)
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
