// The ambient backdrop on a long page, in Chromium, from the page-shell recipe. Sized by the page, its glows
// once stretched into bands thousands of pixels tall; they belong to the first and the last screen, and what lies
// between is the plain background.
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { chromium, type Browser } from "playwright"
import { afterAll, beforeAll, describe, expect, test } from "vitest"

const executablePath = process.env.CHROMIUM_PATH
const available = executablePath ? existsSync(executablePath) : existsSync(chromium.executablePath())
if (!available && process.env.CI) throw new Error("backdrop: Chromium is missing and CI is set; install it (npx playwright install chromium) or set CHROMIUM_PATH")

const DIST = path.join(import.meta.dirname, "../packages/css/dist")
const css = readFileSync(path.join(DIST, "tankster.css"), "utf8")
const shell = /<div data-slot="ambient-backdrop"[^\n]*<\/div>/.exec(readFileSync(path.join(DIST, "recipes/document.html"), "utf8"))![0]
const PAGE = 5000

describe.skipIf(!available)("the ambient backdrop on a long page", { timeout: 60_000 }, () => {
  let browser: Browser
  beforeAll(async () => {
    browser = await chromium.launch(executablePath ? { executablePath } : {})
  })
  afterAll(async () => {
    await browser?.close()
  })

  for (const colorScheme of ["dark", "light"] as const) {
    test.each([[412, 915], [1280, 800]])(`glows in the first and last screen only, at %i px (${colorScheme})`, async (width, height) => {
      const page = await browser.newPage({ colorScheme, viewport: { width, height } })
      try {
        await page.setContent(`<!doctype html><html lang="en-GB"><head><style>${css}</style></head><body><div class="relative isolate min-h-dvh"><svg width="1" height="${PAGE}" aria-hidden="true"></svg>${shell}</div></body></html>`)
        const png = (await page.screenshot({ fullPage: true })).toString("base64")
        /** Per row: how far any pixel is from the page's plain background, read halfway down. */
        const far = await page.evaluate(async (b64) => {
          const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
          const ctx = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true })!
          ctx.drawImage(image, 0, 0)
          const { data } = ctx.getImageData(0, 0, image.width, image.height)
          const plain = (Math.floor(image.height / 2) * image.width + 2) * 4
          return Array.from({ length: image.height }, (_, y) => {
            let most = 0
            for (let x = 0; x < image.width; x++) for (let c = 0; c < 3; c++) most = Math.max(most, Math.abs(data[(y * image.width + x) * 4 + c] - data[plain + c]))
            return most
          })
        }, png)
        expect(far.length).toBeGreaterThanOrEqual(PAGE)
        const most = (rows: number[]) => rows.reduce((a, b) => Math.max(a, b), 0)
        expect(most(far.slice(0, height)), "the first screen glows").toBeGreaterThan(8)
        expect(most(far.slice(-height)), "the last screen glows").toBeGreaterThan(8)
        expect(most(far.slice(height, -height)), "between them, the plain background").toBeLessThanOrEqual(2)
      } finally {
        await page.close()
      }
    })
  }
})
