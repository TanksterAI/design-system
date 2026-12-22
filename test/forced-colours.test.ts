// What forced colours (Windows High Contrast) really draw. axe compares the declared colours; it cannot see the
// plate a browser paints behind text there, which once had the fill's own colour and hid the chosen segment's and
// tab's words (1:1). So this reads the pixels of every option, chosen in turn, in Chromium.
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { createElement } from "react"
import { renderToString } from "react-dom/server"
import { chromium, type Browser, type Locator, type Page } from "playwright"
import { afterAll, beforeAll, describe, expect, test } from "vitest"

import { Badge } from "@tanksterai/react"

const executablePath = process.env.CHROMIUM_PATH
const available = executablePath ? existsSync(executablePath) : existsSync(chromium.executablePath())
if (!available && process.env.CI) throw new Error("forced-colours: Chromium is missing and CI is set; install it (npx playwright install chromium) or set CHROMIUM_PATH")

const DIST = path.join(import.meta.dirname, "../packages/css/dist")
const css = readFileSync(path.join(DIST, "tankster.css"), "utf8")
const recipe = (id: string) => readFileSync(path.join(DIST, `recipes/${id}.html`), "utf8")

/** The contrast between the lightest and darkest pixel inside the words' own box, clear of its edges. */
async function drawnContrast(page: Page, words: Locator): Promise<number> {
  const clip = await words.evaluate((el) => {
    const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (n) => (n.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)).nextNode()!
    const range = document.createRange()
    range.selectNodeContents(text)
    const r = range.getClientRects()[0]
    return { x: r.x + 2, y: r.y + 3, width: r.width - 4, height: r.height - 6 }
  })
  const png = (await page.screenshot({ clip, animations: "disabled" })).toString("base64")
  return page.evaluate(async (b64) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
    const ctx = new OffscreenCanvas(image.width, image.height).getContext("2d")!
    ctx.drawImage(image, 0, 0)
    const px = ctx.getImageData(0, 0, image.width, image.height).data
    const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
    let low = 1
    let high = 0
    for (let i = 0; i < px.length; i += 4) {
      const l = 0.2126 * linear(px[i]) + 0.7152 * linear(px[i + 1]) + 0.0722 * linear(px[i + 2])
      low = Math.min(low, l)
      high = Math.max(high, l)
    }
    return (high + 0.05) / (low + 0.05)
  }, png)
}

describe.skipIf(!available)("words drawn in forced colours", { timeout: 60_000 }, () => {
  let browser: Browser
  beforeAll(async () => {
    browser = await chromium.launch(executablePath ? { executablePath } : {})
  })
  afterAll(async () => {
    await browser?.close()
  })

  for (const colorScheme of ["dark", "light"] as const) {
    test.each([
      ["components-segmented--default", '[data-slot="segmented-option"]'],
      ["components-tabs--default", '[role="tab"]'],
    ])(`%s: every option's words can be read, chosen or not (${colorScheme})`, async (id, options) => {
      const context = await browser.newContext({ colorScheme, forcedColors: "active", reducedMotion: "reduce", viewport: { width: 1024, height: 768 } })
      try {
        const page = await context.newPage()
        await page.setContent(`<!doctype html><html lang="en-GB"><head><style>${css}</style></head><body><div class="p-10">${recipe(id)}</div></body></html>`)
        expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true)
        const all = await page.locator(options).all()
        expect(all.length).toBeGreaterThan(1)
        // One option's words are in a muted element of their own, as a product may write them.
        await all[0].evaluate((el) => {
          const text = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())!
          const span = Object.assign(document.createElement("span"), { className: "text-muted-foreground" })
          text.replaceWith(span)
          span.append(text)
        })
        // And each holds badges that bring a fill of their own.
        const badges = [...recipe("components-badge--tones").matchAll(/<span[^>]*data-slot="badge"[^>]*>[^<]*<\/span>/g), ...["default", "secondary"].map((v) => [renderToString(createElement(Badge, { variant: v as "default" }, v))])].map((m) => m[0])
        expect(badges.length).toBeGreaterThan(2)
        for (const option of all) await option.evaluate((el, html) => el.insertAdjacentHTML("beforeend", html), badges.join(""))
        for (const chosen of all) {
          await chosen.evaluate((el) => {
            const radio = el.querySelector("input")
            if (radio) radio.checked = true
            else for (const tab of el.parentElement!.querySelectorAll('[role="tab"]')) tab.setAttribute("aria-selected", String(tab === el))
          })
          for (const option of all) {
            expect.soft(await drawnContrast(page, option), `${await option.innerText()} while ${await chosen.innerText()} is chosen`).toBeGreaterThanOrEqual(4.5)
            for (const badge of await option.locator('[data-slot="badge"]').all()) expect.soft(await drawnContrast(page, badge), `the badge ${await badge.innerText()} in ${option === chosen ? "the chosen" : "another"} option`).toBeGreaterThanOrEqual(4.5)
          }
        }
      } finally {
        await context.close()
      }
    })
  }
})
