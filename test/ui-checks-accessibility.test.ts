// checkAccessibility's own bookkeeping, run against a stand-in page: the pause it puts on disclosure
// motion is its own stylesheet, put back by identity, and a pause that does not take is reported.
// (That the pause really holds in Chromium is covered by test/browser/recipes.browser.test.ts, through
// layoutProblems, which uses the same rule.) @axe-core/playwright is a product's dependency, not this
// repository's, so a stand-in records what the page looked like when axe would have run.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

const axeRan = vi.hoisted(() => ({ disclosuresOpen: [] as boolean[] }))
vi.mock("@axe-core/playwright", () => ({
  default: class {
    withTags() {
      return this
    }
    include() {
      return this
    }
    disableRules() {
      return this
    }
    async analyze() {
      axeRan.disclosuresOpen.push(fake.details.every((d) => d.open))
      return { violations: [] }
    }
  },
}))

const { checkAccessibility } = await import("../packages/css/dist/ui-checks.mjs")

const PAUSE = "::details-content { transition: none !important; }"

class FakeSheet {
  cssText = ""
  replaceSync(text: string) {
    this.cssText = text
  }
}
type FakeDetails = { open: boolean; duration: string; openDuration?: string; property?: string; attrs: Map<string, string>; getAttribute(n: string): string | null; setAttribute(n: string, v: string): void; removeAttribute(n: string): void }
const makeDetails = (name: string | null, duration = "0s"): FakeDetails => {
  const attrs = new Map<string, string>(name === null ? [] : [["name", name]])
  return { open: false, duration, attrs, getAttribute: (n) => attrs.get(n) ?? null, setAttribute: (n, v) => void attrs.set(n, v), removeAttribute: (n) => void attrs.delete(n) }
}

const fake = { details: [] as FakeDetails[], sheets: [] as FakeSheet[] }

// The few page APIs the check's page-side code touches.
beforeEach(() => {
  fake.details = []
  fake.sheets = []
  axeRan.disclosuresOpen.length = 0
  const doc = {
    get adoptedStyleSheets() {
      return fake.sheets
    },
    set adoptedStyleSheets(next: FakeSheet[]) {
      fake.sheets = next
    },
    getAnimations: () => [],
    querySelector: () => null,
    querySelectorAll: (selector: string) => (selector === "details" ? fake.details : selector === "details[data-ui-checks-name]" ? fake.details.filter((d) => d.attrs.has("data-ui-checks-name")) : []),
  }
  vi.stubGlobal("document", doc)
  vi.stubGlobal("window", globalThis)
  vi.stubGlobal("CSSStyleSheet", FakeSheet)
  vi.stubGlobal("getComputedStyle", (d: FakeDetails) => ({ transitionDuration: d.open && d.openDuration ? d.openDuration : d.duration, transitionProperty: d.property ?? "all" }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  delete (globalThis as { __uiChecksStills?: unknown }).__uiChecksStills
})

// `evaluate` calls the function it is given, here, where the page APIs above stand in for the browser's.
const page = { evaluate: async (fn: (arg?: unknown) => unknown, arg?: unknown) => fn(arg) } as never

describe("checkAccessibility", () => {
  test("has axe see every disclosure open, then puts the page back", async () => {
    fake.details = [makeDetails("group"), makeDetails(null)]
    expect(await checkAccessibility(page)).toEqual([])
    expect(axeRan.disclosuresOpen).toEqual([true])
    expect(fake.details.map((d) => d.attrs.get("name") ?? null)).toEqual(["group", null])
    expect(fake.details.some((d) => d.attrs.has("data-ui-checks-name"))).toBe(false)
    expect(fake.sheets).toEqual([])
    expect("__uiChecksStills" in globalThis).toBe(false)
  })

  test("leaves a stylesheet the page owns where it is, even one with the same rule", async () => {
    fake.details = [makeDetails(null)]
    const owned = new FakeSheet()
    owned.replaceSync(PAUSE)
    fake.sheets = [owned]
    await checkAccessibility(page)
    expect(fake.sheets).toEqual([owned])
    expect(fake.sheets[0]).toBe(owned)
  })

  test("leaves another check's pause where it is while it finishes", async () => {
    fake.details = [makeDetails(null)]
    const other = new FakeSheet()
    other.replaceSync(PAUSE)
    fake.sheets = [other]
    ;(globalThis as { __uiChecksStills?: Map<string, FakeSheet> }).__uiChecksStills = new Map([["another-check", other]])
    await checkAccessibility(page)
    expect(fake.sheets[0]).toBe(other)
    expect(fake.sheets).toHaveLength(1)
    expect([...(globalThis as unknown as { __uiChecksStills: Map<string, unknown> }).__uiChecksStills.keys()]).toEqual(["another-check"])
  })

  test("says so when the pause does not take, without running axe, and puts back only its own sheet", async () => {
    // A product rule that wins over the pause leaves the panel opening slowly.
    fake.details = [makeDetails("group", "10s")]
    const owned = new FakeSheet()
    fake.sheets = [owned]
    expect(await checkAccessibility(page)).toEqual(["a disclosure's opening could not be switched off to measure it: the checks cannot see its content"])
    expect(axeRan.disclosuresOpen).toEqual([])
    expect(fake.details[0].open).toBe(false)
    expect(fake.details[0].attrs.get("name")).toBe("group")
    expect(fake.sheets).toEqual([owned])
    expect("__uiChecksStills" in globalThis).toBe(false)
  })

  test("a list of durations with any above zero counts as moving", async () => {
    fake.details = [makeDetails(null, "0s, 0.2s")]
    expect(await checkAccessibility(page)).toHaveLength(1)
  })

  test("a transition whose property is none does not run, so it is not a failed pause", async () => {
    const quiet = makeDetails(null, "1s")
    quiet.property = "none"
    fake.details = [quiet]
    expect(await checkAccessibility(page)).toEqual([])
    expect(axeRan.disclosuresOpen).toEqual([true])
  })

  test("durations and properties pair up in step, repeating the shorter list", async () => {
    const mixed = makeDetails(null, "0s, 2s")
    mixed.property = "none, opacity"
    fake.details = [mixed]
    expect(await checkAccessibility(page)).toHaveLength(1)
  })

  test("a rule that applies only once the disclosure is open is reported before axe runs", async () => {
    const late = makeDetails("group")
    late.openDuration = "10s"
    fake.details = [late]
    expect(await checkAccessibility(page)).toEqual(["a disclosure's opening could not be switched off to measure it: the checks cannot see its content"])
    expect(axeRan.disclosuresOpen).toEqual([])
    expect(late.attrs.get("name")).toBe("group")
    expect(fake.sheets).toEqual([])
  })

  test("a pause that fails only once a modal is open is reported for that dialog, before axe runs on it", async () => {
    fake.details = [makeDetails(null)]
    const inner = [makeDetails(null)]
    inner[0].openDuration = "10s"
    const dialog = { open: false, id: "menu", showModal() { this.open = true }, close() { this.open = false }, querySelectorAll: () => inner }
    const doc = (globalThis as unknown as { document: { querySelectorAll: (s: string) => unknown[] } }).document
    const base = doc.querySelectorAll
    doc.querySelectorAll = (s: string) => (s === "dialog" ? [dialog] : base(s))
    const result = await checkAccessibility(page)
    expect(result).toEqual(["in dialog #menu: a disclosure's opening could not be switched off to measure it: the checks cannot see its content"])
    expect(axeRan.disclosuresOpen).toEqual([true])
    expect(dialog.open).toBe(false)
  })
})
