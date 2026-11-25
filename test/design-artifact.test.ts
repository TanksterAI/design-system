// The design-system page's files (scripts/design-artifact.mjs) say what the built packages say, in the
// shape claude.ai's Design System type reads: every token valid and in one namespace, every role an
// alias of a primitive in both themes, and a card for every export. The bundles and previews are
// built by the script itself (npm run design-artifact), which fails on any of the checks it carries.
import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

import { declarations, declared, FAMILIES, propType, sourceNotes, tokensJson } from "../scripts/design-artifact.mjs"

const ROOT = path.resolve(import.meta.dirname, "..")
const api = JSON.parse(readFileSync(path.join(ROOT, "api/public-api.json"), "utf8"))
const built = JSON.parse(readFileSync(path.join(ROOT, "packages/tokens/dist/tokens.json"), "utf8"))
const tokens = tokensJson({ ref: "test", sha: "0000000", date: "2026-01-01T00:00:00Z" })

type Token = { name: string; value: string | Record<string, string>; usage: string }
const families = Object.entries(tokens).filter(([, v]) => v && typeof v === "object" && "tokens" in v) as [string, { tokens: Token[] }][]

describe("tokens.json", () => {
  test("every token name is valid and used once across the families", () => {
    const names = families.flatMap(([, f]) => f.tokens.map((t) => t.name))
    for (const name of names) expect(name).toMatch(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/)
    expect(new Set(names).size).toBe(names.length)
  })

  test("every token has a usage note", () => {
    for (const [, f] of families) for (const t of f.tokens) expect(t.usage.length, t.name).toBeGreaterThanOrEqual(10)
  })

  test("every role is an alias of a primitive and resolves to the built value in both themes", () => {
    const colors = tokens.color.tokens as Token[]
    const primitive = new Map(colors.filter((t) => typeof t.value === "string").map((t) => [t.name, t.value as string]))
    for (const prop of Object.keys(built.themes.dark as Record<string, string>)) {
      if (prop === "color-scheme") continue
      const role = colors.find((t) => t.name === prop.slice(2))
      expect(role, prop).toBeDefined()
      for (const theme of ["dark", "light"]) {
        const alias = (role!.value as Record<string, string>)[theme]
        expect(alias).toMatch(/^\{[a-z0-9-]+\}$/)
        expect(primitive.get(alias.slice(1, -1)), `${prop} ${theme}`).toBe(built.themes[theme][prop])
      }
    }
  })

  test("the dark theme comes first, as the products default to it", () => {
    expect(tokens.color.themes.map((t: { id: string }) => t.id)).toEqual(["dark", "light"])
  })

  test("values the page reads: no var(), color-mix() or named colours", () => {
    for (const [family, f] of families) {
      for (const t of f.tokens) {
        for (const v of typeof t.value === "string" ? [t.value] : Object.values(t.value)) {
          expect(v, `${family} ${t.name}`).not.toMatch(/var\(|color-mix|transparent|currentColor/)
          if (family !== "color" && family !== "shadow") expect(v.length, t.name).toBeLessThanOrEqual(200)
        }
      }
    }
  })

  test("the shared lengths are the built ones", () => {
    const spacing = tokens.spacing.tokens as Token[]
    for (const t of spacing) expect(t.value).toBe(built.shared[`--${t.name}`])
    expect((tokens.radius.tokens as Token[]).find((t) => t.name === "radius")?.value).toBe(built.shared["--radius"])
  })
})

describe("component cards", () => {
  test("every export has a card, in exactly one family", () => {
    const parts = FAMILIES.flatMap((f) => f.parts)
    expect(new Set(parts).size).toBe(parts.length)
    const exported = Object.keys(api.components).filter((name) => name !== "cn")
    expect([...parts].sort()).toEqual([...exported].sort())
  })

  test("every family's stories exist", () => {
    for (const family of FAMILIES) {
      for (const story of family.stories) {
        const source = readFileSync(path.join(ROOT, "packages/react/src/components", story.file), "utf8")
        expect(source, `${family.name}: ${story.file} ${story.name}`).toMatch(new RegExp(`export const ${story.name}\\b`))
      }
    }
  })

  test("source notes skip internal helpers", () => {
    const notes = sourceNotes("ui/dialog.tsx", FAMILIES.find((f) => f.name === "Dialog")!.parts)
    expect(notes.some((n) => n.includes("native <dialog>"))).toBe(true)
    expect(notes.some((n) => n.startsWith("Invoker-command attributes"))).toBe(false)
  })

  test("index.d.ts declares every component's props", () => {
    const dts = declarations()
    for (const [name, entry] of Object.entries(api.components as Record<string, { kind: string }>)) {
      if (name === "cn") continue
      const declaration = { function: `export declare function ${name}(`, value: `export declare const ${name}: ` }[entry.kind] ?? `export interface ${name}Props {`
      expect(dts).toContain(declaration)
    }
    // An unresolved prop type throws in declarations(); `unknown` appears only where the source says so.
    expect(dts).toContain("  json?: unknown\n")
    // Types come from the part's own declaration, never from a comment or another part's signature.
    expect(dts).toContain("  level?: 1 | 2 | 3\n")
    expect(dts).toContain("  errors?: Array<{ message?: string } | undefined>\n")
    expect(dts).not.toMatch(/^ {2}\w+\??: .*(?:\*\/|\/\*)/m)
  })

  test("index.d.ts is valid TypeScript", () => {
    const dir = path.join(ROOT, "build/test-design-artifact")
    rmSync(dir, { recursive: true, force: true })
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, "index.d.ts"), declarations())
    const tsc = path.join(ROOT, "node_modules/.bin/tsc")
    const args = ["--ignoreConfig", "--noEmit", "--strict", "--moduleResolution", "bundler", "--module", "esnext", "--jsx", "react-jsx", "--types", "react", path.join(dir, "index.d.ts")]
    try {
      execFileSync(tsc, args, { cwd: ROOT, encoding: "utf8", stdio: "pipe" })
    } catch (error) {
      const { stdout, stderr } = error as { stdout?: string; stderr?: string }
      throw new Error(`tsc rejected index.d.ts:\n${stdout ?? ""}${stderr ?? ""}`)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 60_000)

  test("a prop or a part the declarations do not give is an error, not a guess", () => {
    const dts = "declare function Thing({ a, ...props }: {\n    /** a: not a type */\n    a?: string;\n}): JSX.Element;\ndeclare function other(b: number): string;\n"
    expect(propType(dts, "Thing", "a", {})).toBe("string")
    expect(() => propType(dts, "Thing", "b", {})).toThrow(/Thing\.b: no type/)
    expect(propType(dts, "Thing", "className", {})).toContain("string")
    expect(declared(dts, "other")).toBe("declare function other(b: number): string;")
    expect(() => declared(dts, "missing")).toThrow(/missing: no declaration/)
  })
})
