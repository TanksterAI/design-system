// The drift report's rules, without the network: reading pins, and deciding what needs an alert.
import { describe, expect, test } from "vitest"

import { assess, consumers, destination, inRange, mismatchSince, parse, pinnedVersion } from "../scripts/drift-report.mjs"

const DAY = 86_400_000
const now = Date.parse("2026-12-01T07:00:00Z")
const release = (v: string, daysAgo: number) => ({ version: parse(v)!, date: now - daysAgo * DAY })
const policy = { supportWindowDays: 90, minorGraceDays: 14 }

describe("reading the pinned version", () => {
  test("from package-lock.json, pnpm-lock.yaml, package.json and tankster.version", () => {
    const lock = JSON.stringify({ packages: { "": {}, "node_modules/@tanksterai/css": { version: "1.2.3" } } })
    expect(pinnedVersion("package-lock.json", lock)).toBe("1.2.3")
    expect(pinnedVersion("pnpm-lock.yaml", "  '@tanksterai/css':\n    specifier: 1.4.0\n    version: 1.4.0\n")).toBe("1.4.0")
    expect(pinnedVersion("package.json", JSON.stringify({ dependencies: { "@tanksterai/css": "1.0.0" } }))).toBe("1.0.0")
    expect(pinnedVersion("static/tankster.version", "css@2.1.0\nsha256 abc\n")).toBe("2.1.0")
    expect(pinnedVersion("package.json", JSON.stringify({ dependencies: {} }))).toBeNull()
  })
})

test("advisory ranges", () => {
  expect(inRange(parse("1.2.0")!, ">= 1.0.0, < 1.3.0")).toBe(true)
  expect(inRange(parse("1.3.0")!, ">= 1.0.0, < 1.3.0")).toBe(false)
  expect(inRange(parse("1.0.3")!, "<= 1.0.3")).toBe(true)
})

describe("what needs attention", () => {
  test("nothing, when current", () => {
    expect(assess(parse("1.4.0"), [release("1.4.0", 3), release("1.3.0", 30)], [], now, policy).alerts).toEqual([])
  })
  test("one minor behind is fine; more than one for over 14 days is not", () => {
    const releases = [release("1.5.0", 20), release("1.4.0", 30), release("1.3.0", 60)]
    expect(assess(parse("1.4.0"), releases, [], now, policy).alerts).toEqual([])
    expect(assess(parse("1.3.0"), releases, [], now, policy).alerts).toEqual(["2 minors behind for 20 days"])
    expect(assess(parse("1.3.0"), [release("1.5.0", 5), release("1.4.0", 30), release("1.3.0", 60)], [], now, policy).alerts).toEqual([])
  })
  test("the previous major is supported for 90 days after the next ships, older majors never", () => {
    expect(assess(parse("1.9.0"), [release("2.0.0", 30), release("1.9.0", 60)], [], now, policy).alerts).toEqual([])
    expect(assess(parse("1.9.0"), [release("2.0.0", 100), release("1.9.0", 160)], [], now, policy).alerts).toEqual(["on unsupported major 1 (latest 2)"])
    expect(assess(parse("1.0.0"), [release("3.0.0", 1), release("2.0.0", 30)], [], now, policy).alerts).toEqual(["on unsupported major 1 (latest 3)"])
  })
  test("a version with an advisory", () => {
    const advisories = [{ id: "GHSA-xxxx", ranges: ["< 1.4.1"] }]
    expect(assess(parse("1.4.0"), [release("1.4.1", 1), release("1.4.0", 10)], advisories, now, policy).alerts).toEqual(["on a version with advisory GHSA-xxxx"])
  })
  test("pre-releases never count as the latest", () => {
    expect(assess(parse("1.4.0"), [release("2.0.0-next.0", 40), release("1.4.0", 50)], [], now, policy).alerts).toEqual([])
  })
})

describe("where the report goes", () => {
  // Its table names each product, its version and any advisory it is exposed to: a public
  // repository's issues and logs would publish that, so only a private one gets the issue.
  test("the issue only in a repository GitHub says is private; ntfy only otherwise, failing closed", () => {
    expect(destination({ private: true })).toBe("issue")
    expect(destination({ private: false })).toBe("ntfy-only")
    expect(destination({ private: "true" })).toBe("ntfy-only")
    expect(destination({})).toBe("ntfy-only")
    expect(destination(null)).toBe("ntfy-only")
    expect(destination("private")).toBe("ntfy-only")
  })
})

test("a live mismatch is dated from the saved report in a private repository, and reported at once without one", () => {
  expect(mismatchSince({ app: now - 3 * DAY }, "app", now, "issue")).toBe(now - 3 * DAY)
  expect(mismatchSince({}, "app", now, "issue")).toBe(now)
  // No issue, no state: the weekly run must not wait for a second sighting it can never remember.
  expect(now - mismatchSince({}, "app", now, "ntfy-only")).toBeGreaterThanOrEqual(DAY)
})

test("the product list comes from the secret, and a bad one is refused without quoting it", () => {
  const list = [{ product: "Example", repo: "owner/example", files: ["package.json"], url: null }]
  expect(consumers(JSON.stringify(list))).toEqual(list)
  for (const bad of [undefined, "", "[]", "{}", "owner/example", '[{"repo":"owner/example"}]', JSON.stringify([{ ...list[0], files: [null] }]), JSON.stringify([{ ...list[0], url: false }])]) {
    expect(() => consumers(bad)).toThrow(/^DRIFT_CONSUMERS must be/)
    if (bad) expect(() => consumers(bad)).not.toThrow(/owner\/example/)
  }
})
