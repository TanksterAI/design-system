// Density on a touch screen, in Chromium: compact must never take a control under its own size there, a product's own
// 44 px (h-11) included; inside a comfortable region it returns them to those sizes; and comfortable still applies. With a mouse, compact does its work.
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { chromium, type Browser } from "playwright"
import { afterAll, beforeAll, describe, expect, test } from "vitest"

const executablePath = process.env.CHROMIUM_PATH
const available = executablePath ? existsSync(executablePath) : existsSync(chromium.executablePath())
if (!available && process.env.CI) throw new Error("density: Chromium is missing and CI is set; install it (npx playwright install chromium) or set CHROMIUM_PATH")

const css = readFileSync(path.join(import.meta.dirname, "../packages/css/dist/tankster.css"), "utf8")
const CONTROLS = `<button data-slot="button" data-size="default" class="h-10 px-4">Go</button><button data-slot="button" data-size="default" class="h-11 px-5">Go</button><input data-slot="input" class="h-11 py-2" aria-label="x"><div data-slot="field" class="flex gap-2"></div>`

describe.skipIf(!available)("density by pointer", { timeout: 60_000 }, () => {
  let browser: Browser
  beforeAll(async () => {
    browser = await chromium.launch(executablePath ? { executablePath } : {})
  })
  afterAll(async () => {
    await browser?.close()
  })
  const measure = async (touch: boolean) => {
    const page = await browser.newPage({ viewport: { width: 412, height: 915 }, hasTouch: touch, isMobile: touch })
    try {
      const region = (density: string) => `<section data-density="${density}">${CONTROLS}</section>`
      await page.setContent(`<!doctype html><html lang="en-GB"><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body><section>${CONTROLS}</section>${region("compact")}${region("comfortable")}<div data-density="comfortable">${region("compact")}</div></body></html>`)
      expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(touch)
      return await page.evaluate(() =>
        [...document.querySelectorAll("section")].map((s) =>
          [...s.querySelectorAll("[data-slot]")].map((el) => {
            const c = getComputedStyle(el)
            return [c.height, c.paddingTop, c.paddingLeft, c.gap].join(" ")
          }),
        ),
      )
    } finally {
      await page.close()
    }
  }

  test("on a touch screen compact changes nothing, and comfortable applies", async () => {
    const [plain, compact, comfortable, nested] = await measure(true)
    expect(plain.map((c) => c.split(" ")[0]).slice(0, 3)).toEqual(["40px", "44px", "44px"])
    expect(compact).toEqual(plain)
    expect(nested).toEqual(plain)
    expect(comfortable.slice(0, 3).every((c) => c.startsWith("44px"))).toBe(true)
    expect(comfortable).not.toEqual(plain)
  })

  test("with a mouse compact is 32 px, whatever class the control has", async () => {
    const [plain, compact, , nested] = await measure(false)
    expect(plain[1]).toMatch(/^44px/)
    expect(compact.slice(0, 3).every((c) => c.startsWith("32px"))).toBe(true)
    expect(nested).toEqual(compact)
  })
})
