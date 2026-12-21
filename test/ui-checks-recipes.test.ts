// The library's own recipes pass the focus check it ships: a product that sets `focus: true` must not
// have to patch a look to get through. Every recipe with a control, in both themes, in real Chromium.
// @vitest-environment node
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { chromium, type Browser } from "playwright"
import { afterAll, beforeAll, describe, expect, test } from "vitest"

const { checkFocusIndicators } = await import("../packages/css/dist/ui-checks.mjs")

const executablePath = process.env.CHROMIUM_PATH
const available = executablePath ? existsSync(executablePath) : existsSync(chromium.executablePath())
if (!available && process.env.CI) throw new Error("ui-checks-recipes: Chromium is missing and CI is set; install it (npx playwright install chromium) or set CHROMIUM_PATH")

const DIST = path.join(import.meta.dirname, "../packages/css/dist")
const css = readFileSync(path.join(DIST, "tankster.css"), "utf8")
const index = JSON.parse(readFileSync(path.join(DIST, "recipes/recipes.json"), "utf8")) as { recipes: { id: string; file: string; kind: string; surface?: string }[] }
const CONTROL = /<(?:a\s[^>]*href|button|input(?![^>]*type="hidden")|select|textarea|summary)[\s>]|tabindex="0"/
const recipes = index.recipes
  .filter((r) => !["head", "jsonld", "document"].includes(r.kind))
  .map((r) => ({ ...r, html: readFileSync(path.join(DIST, "recipes", r.file), "utf8") }))
  .filter((r) => CONTROL.test(r.html))

describe.skipIf(!available)("every recipe shows a focus indicator at every Tab stop", () => {
  let browser: Browser
  beforeAll(async () => {
    browser = await chromium.launch(executablePath ? { executablePath } : {})
  })
  afterAll(async () => {
    await browser?.close()
  })

  test("there are recipes with controls to walk", () => {
    expect(recipes.length).toBeGreaterThan(20)
  })

  for (const colorScheme of ["dark", "light"] as const) {
    test.each(recipes.map((r) => [r.id, r] as const))(`%s (${colorScheme})`, async (_id, recipe) => {
      const context = await browser.newContext({ colorScheme, reducedMotion: "reduce", viewport: { width: 1024, height: 768 } })
      try {
        const page = await context.newPage()
        const content = recipe.surface === "glass" ? `<div class="glass rounded-2xl p-6">${recipe.html}</div>` : recipe.html
        await page.setContent(`<!doctype html><html lang="en-GB"><head><style>${css}</style></head><body><div class="p-10">${content}</div></body></html>`)
        const problems = await checkFocusIndicators(page as never)
        // A recipe whose only controls are inside a closed dialog or menu has nothing to reach.
        const reachable = await page.evaluate(() => [...document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex="0"]')].some((el) => (el as HTMLElement).checkVisibility() && !(el as HTMLButtonElement).disabled && !el.closest("[inert]")))
        expect(problems.filter((p: string) => reachable || !p.startsWith("no focusable control"))).toEqual([])
      } finally {
        await context.close()
      }
    })
  }
})
