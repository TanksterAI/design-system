// The library's own recipes pass the focus check it ships: a product that sets `focus: true` must not
// have to patch a look to get through. Every recipe with a control, in both themes, in real Chromium.
// @vitest-environment node
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { chromium, type Browser } from "playwright"
import { afterAll, beforeAll, describe, expect, test } from "vitest"

const { checkFocusIndicators, checkInteractionStates, HOVER_EXEMPT } = await import("../packages/css/dist/ui-checks.mjs")

const executablePath = process.env.CHROMIUM_PATH
const available = executablePath ? existsSync(executablePath) : existsSync(chromium.executablePath())
if (!available && process.env.CI) throw new Error("ui-checks-recipes: Chromium is missing and CI is set; install it (npx playwright install chromium) or set CHROMIUM_PATH")

const DIST = path.join(import.meta.dirname, "../packages/css/dist")
const css = readFileSync(path.join(DIST, "tankster.css"), "utf8")
const index = JSON.parse(readFileSync(path.join(DIST, "recipes/recipes.json"), "utf8")) as { recipes: { id: string; file: string; kind: string; surface?: string }[] }
const CONTROL = /<a\s(?:[^>]*\s)?href=|<(?:button|input(?![^>]*type="hidden")|select|textarea|summary)[\s>]|tabindex="0"/
const recipes = index.recipes
  .filter((r) => !["head", "jsonld", "document"].includes(r.kind))
  .map((r) => ({ ...r, html: readFileSync(path.join(DIST, "recipes", r.file), "utf8") }))
  .filter((r) => CONTROL.test(r.html))

const documentOf = (recipe: { html: string; surface?: string }) => {
  const content = recipe.surface === "glass" ? `<div class="glass rounded-2xl p-6">${recipe.html}</div>` : recipe.html
  return `<!doctype html><html lang="en-GB"><head><style>${css}</style></head><body><div class="p-10">${content}</div></body></html>`
}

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
    // Recipes whose only controls are links are walked too.
    expect(recipes.map((r) => r.id)).toEqual(expect.arrayContaining(["tankster-site--footer", "tankster-console--navigation", "patterns-pages--accessibility-statement"]))
  })

  for (const colorScheme of ["dark", "light"] as const) {
    test.each(recipes.map((r) => [r.id, r] as const))(`%s (${colorScheme})`, async (_id, recipe) => {
      const context = await browser.newContext({ colorScheme, reducedMotion: "reduce", viewport: { width: 1024, height: 768 } })
      try {
        const page = await context.newPage()
        await page.setContent(documentOf(recipe))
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

// Hover and press gaps the library still has, by the message the check gives. Each says why it is not fixed yet;
// one that no longer occurs fails the last test, so the list only shrinks.
const KNOWN_GAPS: { gap: RegExp; why: string }[] = [
  { gap: /footer>p>a "[^"]*": no visible change on (?:hover|press)$/, why: "SiteFooterText styles the links it is given; a hover rule costs 17 bytes gzipped, over the stylesheet's budget" },
  { gap: /p>a "\[contact address\]": no visible change on press$/, why: "a link inside a sentence cannot scale (it is an inline box), and a press colour of its own is over the budget" },
  { gap: /label>(?:span>)?input: no visible change on press$/, why: "Switch and SegmentedOption are pressed through a wrapper that also matches :active when they are disabled; a press that skips it is a rule of its own, 15 bytes gzipped with 9 left in the budget" },
  { gap: /button "(?:Unpair|Ask|Menu)": no visible change on press$/, why: "Button leaves its press out for a control that opens a dialog (aria-haspopup), as shadcn/ui's does" },
]
const met = new Set<RegExp>()
// A recipe whose only Tab stop is a scrolling region has nothing to press.
const pressable = recipes.filter((r) => new RegExp(CONTROL.source.replace('|tabindex="0"', "")).test(r.html))

describe.skipIf(!available)("every control in every recipe answers hover and press", { timeout: 60_000 }, () => {
  let browser: Browser
  beforeAll(async () => {
    browser = await chromium.launch(executablePath ? { executablePath } : {})
  })
  afterAll(async () => {
    await browser?.close()
  })

  for (const colorScheme of ["dark", "light"] as const) {
    test.each(pressable.map((r) => [r.id, r] as const))(`%s (${colorScheme})`, async (_id, recipe) => {
      // A recipe that hides a control from `md` up is checked on a phone as well.
      for (const width of recipe.html.includes("md:hidden") ? [1024, 412] : [1024]) {
        const context = await browser.newContext({ colorScheme, reducedMotion: "reduce", viewport: { width, height: 768 } })
        try {
          const page = await context.newPage()
          await page.setContent(documentOf(recipe))
          const problems: string[] = await checkInteractionStates(page as never)
          // A recipe of text fields or disabled controls has nothing to press; any other must have been measured.
          const idle = await page.evaluate((exempt) => ![...document.querySelectorAll('a[href], button, input, select, textarea, summary, [role="tab"]')].some((el) => !el.matches(exempt) && !el.matches(':disabled, [aria-disabled="true"]')), HOVER_EXEMPT.join(","))
          const fresh = problems.filter((p) => {
            if (idle && p.startsWith("only exempt or disabled")) return false
            const known = KNOWN_GAPS.find(({ gap }) => gap.test(p))
            if (known) met.add(known.gap)
            return !known
          })
          expect(fresh, `at ${width} px`).toEqual([])
        } finally {
          await context.close()
        }
      }
    })
  }

  test("every known gap is still there: take a fixed one off the list", () => {
    expect(KNOWN_GAPS.filter(({ gap }) => !met.has(gap)).map(({ gap }) => String(gap))).toEqual([])
  })
})
