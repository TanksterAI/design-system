// WCAG 1.4.1: colour is not the only way a series is told apart. Every series has its own marker and its
// own line dash, so a reader with no colour vision, or a forced-colours page, still gets six series.
import { describe, expect, test } from "vitest"

import { SERIES_ENCODINGS } from "../stories/patterns/chart-encodings"

describe("data-visualisation series encodings", () => {
  test("six series, numbered in order", () => {
    expect(SERIES_ENCODINGS.map((e) => e.n)).toEqual([1, 2, 3, 4, 5, 6])
  })

  test("every series has a marker of its own", () => {
    expect(new Set(SERIES_ENCODINGS.map((e) => e.marker)).size).toBe(SERIES_ENCODINGS.length)
  })

  test("every series has a line dash of its own (solid counts as one)", () => {
    const dashes = SERIES_ENCODINGS.map((e) => e.dash ?? "solid")
    expect(new Set(dashes).size).toBe(SERIES_ENCODINGS.length)
  })

  test("every series is described in words", () => {
    for (const e of SERIES_ENCODINGS) expect(e.label.length, `series-${e.n} label`).toBeGreaterThan(0)
  })
})
