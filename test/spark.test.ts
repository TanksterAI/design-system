// The spark player (@tanksterai/css/spark): it draws the approved lightning's shapes from the library the
// private logo engine wrote, writes no style attribute, and draws nothing under reduced motion, with no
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
  test("is the engine's data: twelve strikes, each a channel with forks, as fractions of the run", () => {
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
