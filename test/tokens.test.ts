// The token contract, on the built @tanksterai/tokens: the DTCG 2025.10 source is valid, the themes
// only alias raw values, every output in dist/ is byte for byte what a fresh build produces (so a
// hand edit or a stale build fails), and the outputs switch themes the way products rely on.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

import { describe, expect, test } from "vitest"

const PKG = path.resolve(import.meta.dirname, "../packages/tokens")
const read = (p: string) => readFileSync(path.join(PKG, p), "utf8")

type Node = Record<string, unknown>

function tokenFiles(dir = path.join(PKG, "tokens")): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const full = path.join(dir, name)
      return statSync(full).isDirectory() ? tokenFiles(full) : name.endsWith(".tokens.json") ? [full] : []
    })
}

/** Every token in a DTCG tree, with its dotted path and the $type it inherits from its groups. */
function walk(node: Node, at: string[] = [], inherited?: string, out: { path: string; token: Node; type?: string }[] = []) {
  const type = (node.$type as string | undefined) ?? inherited
  if ("$value" in node) {
    out.push({ path: at.join("."), token: node, type })
    return out
  }
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith("$")) continue
    walk(child as Node, [...at, key], type, out)
  }
  return out
}

const files = tokenFiles()
const trees = Object.fromEntries(files.map((f) => [path.relative(PKG, f), JSON.parse(readFileSync(f, "utf8")) as Node]))
const all = Object.entries(trees).flatMap(([file, tree]) => walk(tree).map((t) => ({ ...t, file })))
const byPath = new Map(all.map((t) => [t.path, t]))
const REF = /^\{([^{}]+)\}$/

function resolveType(t: { token: Node; type?: string }, depth = 0): string | undefined {
  const ref = typeof t.token.$value === "string" ? REF.exec(t.token.$value)?.[1] : undefined
  if (!ref) return t.type
  const target = byPath.get(ref)
  return target && depth < 10 ? (t.type ?? resolveType(target, depth + 1)) : undefined
}

describe("DTCG 2025.10 source", () => {
  test("token names are valid and unique", () => {
    expect(all.length).toBeGreaterThan(100)
    // Each theme defines the same role paths; within the shared files plus one theme, paths are unique.
    for (const theme of ["dark", "light"]) {
      const set = all.filter((t) => !t.file.includes("themes") || t.file.includes(theme))
      expect(new Set(set.map((t) => t.path)).size, theme).toBe(set.length)
    }
    for (const { path: p } of all) {
      for (const segment of p.split(".")) expect(segment, p).toMatch(/^[a-z0-9][a-z0-9-]*$/)
    }
  })

  test("every alias points at a token that exists", () => {
    for (const t of all) {
      const ref = typeof t.token.$value === "string" ? REF.exec(t.token.$value)?.[1] : undefined
      if (ref) expect(byPath.has(ref), `${t.path} -> {${ref}}`).toBe(true)
    }
  })

  test("every value matches its type", () => {
    const TYPES = new Set(["color", "dimension", "duration", "cubicBezier", "fontFamily", "number"])
    for (const t of all) {
      const type = resolveType(t)
      expect(TYPES.has(type ?? ""), `${t.path}: $type ${type}`).toBe(true)
      const v = t.token.$value
      if (typeof v === "string" && REF.test(v)) continue
      switch (type) {
        case "color": {
          const c = v as { colorSpace: string; components: number[]; alpha?: number }
          expect(c.colorSpace, t.path).toBe("oklch")
          expect(c.components, t.path).toHaveLength(3)
          const [l, ch, h] = c.components
          expect(l >= 0 && l <= 1 && ch >= 0 && ch <= 0.4 && h >= 0 && h < 360, `${t.path}: ${c.components}`).toBe(true)
          if (c.alpha !== undefined) expect(c.alpha > 0 && c.alpha < 1, `${t.path}: alpha ${c.alpha}`).toBe(true)
          break
        }
        case "dimension":
          expect(v, t.path).toMatchObject({ value: expect.any(Number), unit: expect.stringMatching(/^(px|rem)$/) })
          break
        case "duration":
          expect(v, t.path).toMatchObject({ value: expect.any(Number), unit: expect.stringMatching(/^(ms|s)$/) })
          break
        case "cubicBezier": {
          const b = v as number[]
          expect(b, t.path).toHaveLength(4)
          expect(b[0] >= 0 && b[0] <= 1 && b[2] >= 0 && b[2] <= 1, `${t.path}: x must be in [0, 1]`).toBe(true)
          break
        }
        case "fontFamily":
          expect(Array.isArray(v) || typeof v === "string", t.path).toBe(true)
          break
        case "number":
          expect(typeof v, t.path).toBe("number")
          break
      }
    }
  })

  test("the themes only alias raw values, and define the same roles", () => {
    const roles = (file: string) => all.filter((t) => t.file === file)
    const dark = roles(path.join("tokens", "themes", "dark.tokens.json"))
    const light = roles(path.join("tokens", "themes", "light.tokens.json"))
    expect(dark.length).toBeGreaterThan(40)
    expect(light.map((t) => t.path)).toEqual(dark.map((t) => t.path))
    for (const t of [...dark, ...light]) {
      expect(t.token.$value, `${t.file}: ${t.path} must alias a primitive`).toMatch(/^\{color\.[a-z0-9-]+\}$/)
    }
  })

  test("the --tk-* aliases only alias", () => {
    for (const t of all.filter((x) => x.path.startsWith("tk."))) expect(t.token.$value, t.path).toMatch(REF)
  })

  test("the carried-over roles and scales exist", () => {
    for (const p of ["role.success", "role.surface-raised", "role.line", "role.destructive-foreground", "role.destructive-hover"]) {
      expect(byPath.has(p), p).toBe(true)
    }
    for (const n of [1, 2, 3, 4, 5, 6, 7]) expect(byPath.has(`space.${n}`)).toBe(true)
    for (const n of ["sm", "md", "lg", "xl", "pill"]) expect(byPath.has(`radius.fixed.${n}`)).toBe(true)
    for (const n of ["duration.fast", "duration.base", "duration.slow", "easing.out", "easing.standard", "easing.spring"]) {
      expect(byPath.has(n), n).toBe(true)
    }
  })
})

describe("built outputs", () => {
  const OUTPUTS = ["tokens.css", "tankster.css", "tokens.json", "SHA256SUMS"]

  test("dist/ is byte for byte what a fresh build produces", () => {
    // Built into a temporary directory, so a stale or hand-edited dist/ keeps failing until it is
    // rebuilt (`npm run build`) and committed.
    const out = mkdtempSync(path.join(tmpdir(), "tokens-"))
    try {
      execFileSync(process.execPath, [path.join(PKG, "scripts/build.mjs"), out], { stdio: "pipe" })
      expect(readdirSync(out).sort()).toEqual([...OUTPUTS].sort())
      for (const f of OUTPUTS) {
        expect(readFileSync(path.join(out, f), "utf8"), `dist/${f} is stale or edited: run npm run build and commit it`).toBe(read(`dist/${f}`))
      }
    } finally {
      rmSync(out, { recursive: true, force: true })
    }
  })

  test("SHA256SUMS lists every output with its hash", () => {
    const sums = read("dist/SHA256SUMS").trim().split("\n")
    expect(sums).toHaveLength(3)
    for (const line of sums) {
      const [hash, file] = line.split(/\s+/)
      expect(createHash("sha256").update(read(`dist/${file}`)).digest("hex"), file).toBe(hash)
    }
  })

  /** The declarations of the first block whose selector is exactly `selector`. */
  function block(css: string, selector: string): Record<string, string> {
    const start = css.indexOf(`${selector} {`)
    if (start === -1) throw new Error(`no ${selector} block`)
    const open = css.indexOf("{", start)
    const close = css.indexOf("}", open)
    return Object.fromEntries(Array.from(css.slice(open + 1, close).matchAll(/(--[\w-]+|color-scheme):\s*([^;]+);/g), (m) => [m[1], m[2].trim()]))
  }

  for (const file of ["tokens.css", "tankster.css"]) {
    test(`${file} switches theme with .dark / .light and [data-theme] on any element`, () => {
      const css = read(`dist/${file}`)
      const dark = block(css, ':root,\n.dark,\n[data-theme="dark"]')
      const media = block(css, '  :root:not(.dark):not([data-theme="dark"])')
      const light = block(css, '.light,\n[data-theme="light"]')
      expect(Object.keys(dark).length).toBeGreaterThan(10)
      expect(media, "the system light theme and .light must be identical").toEqual(light)
      expect(Object.keys(light).sort()).toEqual(Object.keys(dark).sort())
      expect(css).toContain("@media (prefers-color-scheme: light)")
      // Each theme block sets color-scheme, so scrollbars and form controls follow it even when a
      // product loads only this file.
      expect(dark["color-scheme"]).toBe("dark")
      expect(media["color-scheme"]).toBe("light")
      expect(light["color-scheme"]).toBe("light")
    })
  }

  test("the Ember Glass values keep their written form: glass saturation is 140%", () => {
    expect(read("dist/tokens.css")).toContain("--glass-saturate: 140%;")
    expect(JSON.parse(read("dist/tokens.json")).shared["--glass-saturate"]).toBe("140%")
  })

  test("tankster.css writes every --tk-* alias as a literal, never var()", () => {
    const css = read("dist/tankster.css")
    expect(css).not.toMatch(/var\(/)
    expect(css).toMatch(/--tk-accent: oklch\(/)
    const json = JSON.parse(read("dist/tokens.json"))
    for (const theme of ["dark", "light"]) {
      expect(json.tk.themes[theme]["--tk-accent"], "--tk-accent maps to primary").toBe(json.themes[theme]["--primary"])
      expect(json.tk.themes[theme]["--tk-accent"]).not.toBe(json.themes[theme]["--accent"])
    }
  })

  test("tokens.json agrees with tokens.css", () => {
    const css = read("dist/tokens.css")
    const json = JSON.parse(read("dist/tokens.json"))
    const dark = block(css, ':root,\n.dark,\n[data-theme="dark"]')
    for (const [name, value] of Object.entries(json.themes.dark)) expect(dark[name], name).toBe(value)
    const shared = block(css, ":root")
    for (const [name, value] of Object.entries(json.shared)) expect(shared[name], name).toBe(value)
  })
})
