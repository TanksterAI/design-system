// The spark player (@tanksterai/css/spark): it draws the approved lightning's shapes from the shipped
// library, writes no style attribute, and draws nothing under reduced motion, with no
// library, or when the visit is not shown it. Run on the built package, against a small stand-in DOM.
import { readFileSync } from "node:fs"

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

const library = JSON.parse(readFileSync(new URL("../packages/css/dist/spark/bolts.json", import.meta.url), "utf8"))
const { createSpark, asBox } = await import("../packages/css/dist/spark.mjs")

type El = {
  tag: string
  attrs: Record<string, string>
  children: El[]
  isConnected: boolean
  parent: El | null
  firstChild: El | null
  setAttribute(k: string, v: string): void
  appendChild(c: El): El
  remove(): void
  animate(): void
}
const made: El[] = []
function element(tag: string): El {
  const el: El = {
    tag,
    attrs: {},
    children: [],
    isConnected: true,
    parent: null,
    get firstChild() {
      return this.children[0] ?? null
    },
    setAttribute(k, v) {
      this.attrs[k] = v
    },
    appendChild(c) {
      c.parent = this
      this.children.push(c)
      return c
    },
    remove() {
      this.isConnected = false
      if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this)
    },
    animate() {},
  }
  made.push(el)
  return el
}

function stand(reduced: boolean, forced = false) {
  const body = element("body")
  vi.stubGlobal("document", { createElementNS: (_: string, tag: string) => element(tag), body })
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("forced-colors") ? forced : q.includes("reduced-motion") ? reduced : false }))
  vi.stubGlobal("innerWidth", 1000)
  vi.stubGlobal("innerHeight", 800)
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => fn())
  return body
}
const box = (x: number) => ({ x, y: 100, w: 80, h: 40, r: 20 })

beforeEach(() => {
  made.length = 0
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("the spark library", () => {
  test("is the shipped library: twelve strikes, each a channel with forks, as fractions of the run", () => {
    expect(library.bolts).toHaveLength(12)
    for (const b of library.bolts) {
      expect(b.main.length).toBeGreaterThan(20)
      expect(b.main[0]).toEqual([0, 0])
      expect(b.main.at(-1)[0]).toBe(1)
      expect(b.forks.length).toBeGreaterThan(0)
    }
  })
})

describe("createSpark", () => {
  test("draws strikes from the library and writes no style attribute", () => {
    stand(false)
    const announced: unknown[] = []
    const spark = createSpark({ bolts: library, announce: (m: unknown) => announced.push(m) })
    spark.run(box(0), box(300))
    vi.advanceTimersByTime(900)
    const lines = made.filter((e) => e.tag === "polyline")
    expect(lines.length).toBeGreaterThan(6)
    expect(announced).toEqual([{ kind: "select", drawn: true }])
    for (const e of made) expect(Object.keys(e.attrs)).not.toContain("style")
    // every point is a finite number
    for (const e of lines) for (const n of e.attrs.points!.split(/[ ,]/)) expect(Number.isFinite(Number(n))).toBe(true)
  })
  test("takes the next shape each strike, so repeated strikes differ", () => {
    stand(false)
    const spark = createSpark({ bolts: library })
    spark.run(box(0), box(300))
    vi.advanceTimersByTime(900)
    const cores = made.filter((e) => e.attrs.class === "spark-core").map((e) => e.attrs.points)
    expect(new Set(cores).size).toBeGreaterThan(3)
  })
  test("keeps strikes at least minGap apart: a moment inside the gap is announced as not drawn", () => {
    stand(false)
    const announced: { drawn: boolean }[] = []
    const spark = createSpark({ bolts: library, announce: (m: { drawn: boolean }) => announced.push(m) })
    spark.run(box(0), box(300))
    spark.run(box(0), box(300))
    vi.advanceTimersByTime(1300)
    spark.run(box(0), box(300))
    expect(announced.map((m) => m.drawn)).toEqual([true, false, true])
    const free = createSpark({ bolts: library, minGap: 0, announce: (m: { drawn: boolean }) => announced.push(m) })
    free.run(box(0), box(300))
    free.run(box(0), box(300))
    expect(announced.slice(3).map((m) => m.drawn)).toEqual([true, true])
  })
  test("draws nothing under reduced motion, but still says the moment came and was not drawn", () => {
    stand(true)
    const announced: unknown[] = []
    const spark = createSpark({ bolts: library, announce: (m: unknown) => announced.push(m) })
    spark.run(box(0), box(300))
    vi.advanceTimersByTime(900)
    expect(made.filter((e) => e.tag === "polyline")).toHaveLength(0)
    expect(announced).toEqual([{ kind: "select", drawn: false }])
  })
  test("draws nothing in forced colours (no overlay is even created), but announces the moment as not drawn", () => {
    const body = stand(false, true)
    const announced: unknown[] = []
    const spark = createSpark({ bolts: library, announce: (m: unknown) => announced.push(m) })
    spark.run(box(0), box(300))
    spark.charge(element("button") as never)
    vi.advanceTimersByTime(900)
    expect(made.filter((e) => e.tag === "polyline")).toHaveLength(0)
    expect(made.filter((e) => e.tag === "svg")).toHaveLength(0)
    expect(body.children).toHaveLength(0)
    expect(announced).toEqual([{ kind: "select", drawn: false }, { kind: "charge", drawn: false }])
  })
  test("positive control: the same calls draw when forced colours are off", () => {
    stand(false, false)
    const spark = createSpark({ bolts: library })
    spark.run(box(0), box(300))
    vi.advanceTimersByTime(900)
    expect(made.filter((e) => e.tag === "svg")).toHaveLength(1)
    expect(made.filter((e) => e.tag === "polyline").length).toBeGreaterThan(6)
  })
  test("the indicator's stretch is also still in forced colours and under reduced motion, and runs otherwise (positive control)", () => {
    const stretched = (reduced: boolean, forced: boolean) => {
      stand(reduced, forced)
      let calls = 0
      const indicator = { animate: () => void calls++ }
      const scope = { querySelector: (q: string) => (q.includes("spark") ? indicator : null) }
      createSpark({ bolts: library }).stretch(scope as never)
      return calls
    }
    expect(stretched(false, false)).toBe(1)
    expect(stretched(false, true)).toBe(0)
    expect(stretched(true, false)).toBe(0)
  })
  test("works without matchMedia at all", () => {
    stand(false)
    vi.stubGlobal("matchMedia", undefined)
    createSpark({ bolts: library }).run(box(0), box(300))
    vi.advanceTimersByTime(900)
    expect(made.filter((e) => e.tag === "polyline").length).toBeGreaterThan(6)
  })
  test("draws nothing when the visit is not shown the spark, or when the library is missing or malformed", () => {
    stand(false)
    createSpark({ bolts: library, enabled: () => false }).run(box(0), box(300))
    createSpark({ bolts: { version: 1, bolts: [] } }).run(box(0), box(300))
    createSpark({ bolts: { bolts: [{ main: "no" }] } as never }).run(box(0), box(300))
    vi.advanceTimersByTime(900)
    expect(made.filter((e) => e.tag === "polyline")).toHaveLength(0)
  })
})

describe("asBox", () => {
  test("accepts only boxes whose every field is a finite number", () => {
    expect(asBox({ x: 1, y: 2, w: 3, h: 4, r: 5 })).toEqual({ x: 1, y: 2, w: 3, h: 4, r: 5 })
    expect(asBox({ x: 1, y: 2, w: 3, h: 4 })).toBeUndefined()
    expect(asBox({ x: 1, y: 2, w: Infinity, h: 4, r: 5 })).toBeUndefined()
    expect(asBox("x")).toBeUndefined()
  })
})

// `listen`, `press` and `arrive`, against the same stand-in: what is pressed decides what is drawn.
describe("listen", () => {
  type Target = Record<string, unknown>
  const control = (slot: string, extra: Target = {}): Target => {
    const el: Target = {
      isConnected: true,
      parentElement: null,
      matches: (q: string) => q.includes(`[data-slot="${slot}"]`),
      closest: (q: string) => (q.includes(`[data-slot="${slot}"]`) ? el : null),
      getAttribute: () => null,
      hasAttribute: () => false,
      getBoundingClientRect: () => ({ left: 10, top: 20, width: 120, height: 40 }),
      getClientRects: () => [1],
      ...extra,
    }
    return el
  }
  function ready(options: { reduced?: boolean; minGap?: number } = {}) {
    stand(options.reduced ?? false)
    const store = new Map<string, string>()
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) })
    vi.stubGlobal("getComputedStyle", () => ({ borderTopLeftRadius: "20px" }))
    vi.stubGlobal("location", new URL("https://example.test/"))
    const heard: Record<string, (e: unknown) => void> = {}
    const root = { addEventListener: (k: string, f: (e: unknown) => void) => void (heard[k] = f), removeEventListener: () => {}, querySelectorAll: () => [] }
    const announced: { kind: string; drawn: boolean }[] = []
    const spark = createSpark({ bolts: library, minGap: options.minGap, announce: (m: { kind: string; drawn: boolean }) => announced.push(m) })
    spark.listen(root as never)
    const click = (target: Target) => {
      heard.click!({ target, button: 0 })
      vi.advanceTimersByTime(20)
    }
    return { spark, click, announced, store, heard }
  }
  const lines = () => made.filter((e) => e.tag === "polyline").length

  test("a press on a button strikes it; a scroll, which sends no click, strikes nothing", () => {
    const { click, announced } = ready()
    expect(lines()).toBe(0)
    click(control("button"))
    expect(lines()).toBeGreaterThan(0)
    expect(announced).toEqual([{ kind: "press", drawn: true }])
  })
  test("draws nothing under reduced motion", () => {
    const { click } = ready({ reduced: true })
    click(control("button"))
    expect(lines()).toBe(0)
  })
  test("keeps the 1.2 s gap between presses", () => {
    const { click, announced } = ready()
    click(control("button"))
    click(control("button"))
    expect(announced.map((m) => m.drawn)).toEqual([true, false])
  })
  test("closing a disclosure is quiet, opening it is answered", () => {
    const { click, announced } = ready()
    const summary = (open: boolean) =>
      control("disclosure-trigger", { matches: (q: string) => q === "summary" || q.includes('[data-slot="disclosure-trigger"]'), parentElement: { open, matches: () => false, hasAttribute: () => false, parentElement: null } })
    click(summary(true))
    expect(announced).toHaveLength(0)
    click(summary(false))
    expect(announced).toEqual([{ kind: "press", drawn: true }])
  })
  const link = (slot: string, href: string) => {
    const el = control(slot, { href, target: "" })
    el.closest = (q: string) => (q === "a[href]" || q.includes(`[data-slot="${slot}"]`) ? el : null)
    return el
  }
  test("a menu link to another page is struck on that page, not on this one", () => {
    const { click, announced, store } = ready()
    vi.stubGlobal("document", { ...document, querySelectorAll: () => [] })
    click(link("site-menu-link", "https://example.test/about"))
    expect(announced).toHaveLength(0)
    expect([...store.keys()]).toEqual(["tankster-spark-page"])
    click(link("site-menu-link", "https://elsewhere.test/"))
    expect(announced).toHaveLength(1)
  })
  test("arrive runs along the header once, after what is left of the gap", () => {
    const { spark, announced, store } = ready()
    const header = control("site-brand")
    vi.stubGlobal("document", { ...document, querySelectorAll: (q: string) => (q.includes("site-menu-button") || q.includes("site-brand") ? [header] : []) })
    store.set("tankster-spark-page", JSON.stringify({ at: Date.now() - 200 }))
    spark.arrive()
    vi.advanceTimersByTime(900)
    expect(announced).toHaveLength(0)
    vi.advanceTimersByTime(200)
    expect(announced).toEqual([{ kind: "page", drawn: true }])
    spark.arrive()
    expect(announced).toHaveLength(1)
  })
  test("arrive does nothing for a visitor who did not follow a link", () => {
    const { spark, announced } = ready()
    spark.arrive()
    vi.advanceTimersByTime(2000)
    expect(announced).toHaveLength(0)
  })
  const card = (variant: "ghost" | "link") => {
    const tile = control("card")
    const button = control("button", { matches: () => false })
    const inside = control("card", { closest: (q: string) => (q === '[data-slot="button"]' ? button : q.includes('[data-slot="card"]') ? tile : null) })
    return { button: inside, variant }
  }
  test("a quiet button inside a linked card is quiet; the card itself is answered", () => {
    const { click, announced } = ready()
    click(card("ghost").button)
    expect(announced).toHaveLength(0)
    click(control("card"))
    expect(announced).toHaveLength(1)
  })
  const panel = (open: boolean) => {
    const el = element("dialog")
    Object.assign(el, { matches: (q: string) => open && q === "dialog[open]", hasAttribute: () => false, getBoundingClientRect: () => ({ left: 0, top: 0 }), parentElement: null })
    return el
  }
  const invoker = (attrs: Record<string, string>) => control("site-menu-button", { getAttribute: (n: string) => attrs[n] ?? null })
  test("a press that closes the menu is quiet; one that opens it is answered", () => {
    for (const [open, attrs, drawn] of [
      [false, { popovertarget: "menu" }, 1],
      [true, { popovertarget: "menu" }, 0],
      [false, { popovertarget: "menu", popovertargetaction: "hide" }, 0],
      [true, { commandfor: "menu", command: "close" }, 0],
    ] as const) {
      const { click, announced } = ready()
      const menu = panel(open)
      vi.stubGlobal("document", { ...document, getElementById: () => menu })
      click(invoker(attrs))
      expect(announced, JSON.stringify([open, attrs])).toHaveLength(drawn)
    }
  })
  test("a click a later handler cancels records no page change", () => {
    const { store, heard } = ready()
    vi.stubGlobal("document", { ...document, querySelectorAll: () => [] })
    const event = { target: link("site-menu-link", "https://example.test/about"), button: 0, defaultPrevented: false }
    heard.click!(event)
    event.defaultPrevented = true
    vi.advanceTimersByTime(20)
    expect(store.size).toBe(0)
  })
  const header = () => {
    const el = control("site-brand")
    el.closest = () => null
    vi.stubGlobal("document", { ...document, querySelectorAll: (q: string) => (q.includes("site-menu-button") || q.includes("site-brand") ? [el] : []) })
    return el
  }
  test("the last page's strike counts towards this page's gap, with or without somewhere to arrive", () => {
    for (const record of [{ to: "/" }, { to: "/elsewhere" }]) {
      const { spark, click, announced, store } = ready()
      header()
      store.set("tankster-spark-page", JSON.stringify({ ...record, at: Date.now() - 100 }))
      spark.arrive()
      click(control("button"))
      expect(announced).toEqual([{ kind: "press", drawn: false }])
    }
  })
  test("arrive draws only on the page the link named, and never in a quiet header", () => {
    const { spark, announced, store } = ready()
    const el = header()
    store.set("tankster-spark-page", JSON.stringify({ at: 0, to: "/about" }))
    spark.arrive()
    el.closest = (q: string) => (q === '[data-spark="off"]' ? el : null)
    store.set("tankster-spark-page", JSON.stringify({ at: 0, to: "/" }))
    spark.arrive()
    vi.advanceTimersByTime(2000)
    expect(announced).toHaveLength(0)
  })
  const radio = (name: string, extra: Target = {}): Target => {
    const el: Target = {
      name,
      form: null,
      ownerDocument: {},
      isConnected: true,
      parentElement: null,
      matches: (q: string) => q === 'input[type="radio"]',
      closest: () => null,
      hasAttribute: () => false,
      getBoundingClientRect: () => ({ left: 10, top: 20, width: 20, height: 20 }),
      ...extra,
    }
    return el
  }
  test("radios without a name are not a group", () => {
    const { heard, announced } = ready({ minGap: 0 })
    const owner = {}
    for (const input of [radio("", { ownerDocument: owner }), radio("", { ownerDocument: owner })]) heard.change!({ target: input })
    expect(announced.map((m) => m.kind)).toEqual(["press", "press"])
  })
  test("a radio change inside an open dialog is drawn inside it", () => {
    const { heard, announced } = ready({ minGap: 0 })
    const dialog = panel(true)
    const owner = {}
    for (const input of [radio("plan", { ownerDocument: owner, parentElement: dialog }), radio("plan", { ownerDocument: owner, parentElement: dialog, getBoundingClientRect: () => ({ left: 200, top: 20, width: 20, height: 20 }) })]) {
      heard.change!({ target: input })
      vi.advanceTimersByTime(20)
    }
    expect(announced.map((m) => m.kind)).toEqual(["press", "select"])
    expect(document.body.children).toHaveLength(0)
    expect((dialog as unknown as El).children).toHaveLength(1)
  })
  test("a cancelled click leaves the last accepted page change as it was", () => {
    const { store, heard } = ready()
    vi.stubGlobal("document", { ...document, querySelectorAll: () => [] })
    const go = (href: string) => {
      const event = { target: link("site-menu-link", href), button: 0, defaultPrevented: false }
      heard.click!(event)
      return event
    }
    go("https://example.test/about")
    vi.advanceTimersByTime(20)
    go("https://example.test/products").defaultPrevented = true
    vi.advanceTimersByTime(20)
    expect(JSON.parse(store.get("tankster-spark-page")!).to).toBe("/about")
  })
  test("a header that goes quiet while the arrival waits is left alone", () => {
    const { spark, announced, store } = ready()
    const el = header()
    store.set("tankster-spark-page", JSON.stringify({ at: Date.now() - 200, to: "/" }))
    spark.arrive()
    el.closest = (q: string) => (q === '[data-spark="off"]' ? el : null)
    vi.advanceTimersByTime(2000)
    expect(announced).toHaveLength(0)
  })
  const hush = { closest: (q: string) => (q === '[data-spark="off"]' ? {} : null) }
  test("a quiet label or a quiet panel is not struck", () => {
    const { heard, click, announced } = ready({ minGap: 0 })
    heard.change!({ target: radio("plan", { labels: [hush] }) })
    const menu = Object.assign(panel(false), hush)
    vi.stubGlobal("document", { ...document, getElementById: () => menu })
    click(invoker({ popovertarget: "menu" }))
    expect(announced).toHaveLength(0)
  })
  test("two strikes accepted apart but drawn together keep the gap", () => {
    const { spark } = ready()
    const frames: (() => void)[] = []
    vi.stubGlobal("requestAnimationFrame", (fn: () => void) => void frames.push(fn))
    spark.press(control("button") as never)
    vi.advanceTimersByTime(1300)
    spark.press(control("button") as never)
    for (const frame of frames) frame()
    vi.advanceTimersByTime(20)
    expect(made.filter((e) => e.attrs.class === "spark-run spark-small")).toHaveLength(1)
  })
  test("a link clicked while another is still being handled counts only once each is done", () => {
    const { store, heard } = ready()
    vi.stubGlobal("document", { ...document, querySelectorAll: () => [] })
    const click = (href: string) => ({ target: link("site-menu-link", href), button: 0, defaultPrevented: false })
    const outer = click("https://example.test/about")
    const nested = click("https://example.test/products")
    heard.click!(outer)
    heard.click!(nested)
    outer.defaultPrevented = nested.defaultPrevented = true
    vi.advanceTimersByTime(20)
    expect(store.size).toBe(0)
  })
  test("the popover action is read in any case, and an unknown one toggles", () => {
    for (const [open, action, drawn] of [
      [true, "HIDE", 0],
      [true, "", 0],
      [true, "bogus", 0],
      [false, "bogus", 1],
      [true, "SHOW", 1],
    ] as const) {
      const { click, announced } = ready()
      const menu = panel(open)
      vi.stubGlobal("document", { ...document, getElementById: () => menu })
      click(invoker({ popovertarget: "menu", popovertargetaction: action }))
      expect(announced, JSON.stringify([open, action])).toHaveLength(drawn)
    }
  })
  test("watch leaves a quiet region alone", () => {
    for (const isQuiet of [false, true]) {
      const { spark, announced } = ready()
      vi.stubGlobal("MutationObserver", class { observe() {} disconnect() {} })
      const option = () => control("label")
      let chosen = option()
      let changed = () => {}
      const scope = {
        closest: (q: string) => (isQuiet && q === '[data-spark="off"]' ? {} : null),
        querySelector: (q: string) => (q.includes("checked") ? chosen : null),
        addEventListener: (_: string, fn: () => void) => void (changed = fn),
        removeEventListener: () => {},
      }
      spark.watch({ querySelectorAll: () => [scope] } as never)
      chosen = option()
      changed()
      vi.advanceTimersByTime(20)
      expect(announced).toHaveLength(isQuiet ? 0 : 1)
    }
  })
  const drawnStrikes = () => made.filter((e) => e.attrs.class === "spark-run spark-small").length
  const off = (q: string) => (q === '[data-spark="off"]' ? {} : null)
  test("a control marked quiet after its press was accepted is not struck", () => {
    for (const marked of ["control", "opened"]) {
      const { spark } = ready()
      const frames: (() => void)[] = []
      vi.stubGlobal("requestAnimationFrame", (fn: () => void) => void frames.push(fn))
      const el = control("button")
      const opened = Object.assign(panel(false), { closest: (_: string): unknown => null })
      spark.press(el as never, { opened: opened as never })
      Object.assign(marked === "control" ? el : opened, { closest: off })
      for (const frame of frames) frame()
      vi.advanceTimersByTime(20)
      expect(drawnStrikes(), marked).toBe(0)
    }
  })
  test("a direct press on a quiet control, or one that opens a quiet panel, draws nothing", () => {
    const { spark, announced } = ready()
    spark.press(control("button", { closest: off }) as never)
    spark.press(control("button") as never, { opened: control("card", { closest: off }) as never })
    vi.advanceTimersByTime(20)
    expect(announced).toHaveLength(0)
  })
  test("watch leaves an option whose own radio is quiet alone, as the new choice and as the old one", () => {
    const { spark, announced } = ready({ minGap: 0 })
    vi.stubGlobal("MutationObserver", class { observe() {} disconnect() {} })
    const option = (isQuiet: boolean) => control("label", { tagName: "LABEL", closest: () => null, control: { closest: isQuiet ? off : () => null } })
    let chosen = option(false)
    let changed = () => {}
    spark.watch({
      querySelectorAll: () => [
        {
          closest: () => null,
          querySelector: (q: string) => (q.includes("checked") ? chosen : null),
          addEventListener: (_: string, fn: () => void) => void (changed = fn),
          removeEventListener: () => {},
        },
      ],
    } as never)
    for (const isQuiet of [true, false]) {
      chosen = option(isQuiet)
      changed()
      vi.advanceTimersByTime(20)
      expect(announced).toHaveLength(0)
    }
  })
  test("the last strike's time is kept when the page is left, and read by the page shown next", () => {
    const listeners: Record<string, (() => void)[]> = {}
    vi.stubGlobal("addEventListener", (k: string, fn: () => void) => void (listeners[k] ??= []).push(fn))
    const fire = (k: string) => listeners[k]!.forEach((fn) => fn())
    const { click, store } = ready()
    const backForward = createSpark({ bolts: library })
    click(control("button"))
    fire("pagehide")
    const at = store.get("tankster-spark-at")
    expect(Number(at)).toBeGreaterThan(0)
    // A reloaded page reads it as it starts; a page restored from the back-forward cache when it is shown.
    const announced: boolean[] = []
    const reloaded = createSpark({ bolts: library, announce: (m: { drawn: boolean }) => announced.push(m.drawn) })
    reloaded.press(control("button") as never)
    expect(announced).toEqual([false])
    fire("pageshow")
    const before = drawnStrikes()
    backForward.press(control("button") as never)
    vi.advanceTimersByTime(20)
    expect(drawnStrikes()).toBe(before)
    // An older clock never replaces a newer one.
    fire("pagehide")
    expect(store.get("tankster-spark-at")).toBe(at)
    vi.advanceTimersByTime(1300)
    backForward.press(control("button") as never)
    vi.advanceTimersByTime(20)
    expect(drawnStrikes()).toBeGreaterThan(before)
  })
})
