// The design-system page's files (scripts/design-artifact.mjs) say what the built packages say, in the
// shape claude.ai's Design System type reads: every token valid and in one namespace, every role an
// alias of a primitive in both themes, and a card for every export. The bundles and previews are
// built by the script itself (npm run design-artifact), which fails on any of the checks it carries.
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

import ts from "typescript-api"

import { declarations, FAMILIES, familyReadme, sourceNotes, tokensJson } from "../scripts/design-artifact.mjs"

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
      const expected = entry.kind === "function" ? `export declare function ${name}(` : entry.kind === "value" ? `export declare const ${name}: ` : `export interface ${name}Props {`
      expect(dts).toContain(expected)
    }
    expect(dts).not.toContain(": unknown")
  })

  test("every family's README renders and names each of its parts", () => {
    for (const family of FAMILIES) {
      const readme = familyReadme(family)
      for (const part of family.parts) {
        expect(readme.includes(`**${part}**`) || readme.includes(`- \`${part}`), `${family.name} README names ${part}`).toBe(true)
      }
    }
  })

  // Substrings cannot tell a broken type from a good one (a JSDoc line read as a type, a type cut off
  // at its first line): the TypeScript compiler can. The page ships this file to agents and editors.
  test("index.d.ts compiles", () => {
    const file = path.join(ROOT, "build/design-artifact-index.check.d.ts")
    const source = declarations()
    const options = { strict: true, noEmit: true, skipLibCheck: false, types: [], typeRoots: [path.join(ROOT, "node_modules/@types")], jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022 }
    const host = ts.createCompilerHost(options)
    const read = host.readFile.bind(host)
    host.readFile = (name) => (path.resolve(name) === file ? source : read(name))
    host.fileExists = ((exists) => (name: string) => path.resolve(name) === file || exists(name))(host.fileExists.bind(host))
    const program = ts.createProgram([file], options, host)
    const errors = ts.getPreEmitDiagnostics(program).filter((d) => d.file && path.resolve(d.file.fileName) === file)
    expect(errors.map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"))).toEqual([])
  })
})

describe("the storybook/test stub", () => {
  // The previews bundle the stories with storybook/test replaced by a stub, and the bundler refuses a
  // story that imports a name the stub does not export.
  test("exports every name a story imports from storybook/test", () => {
    const script = readFileSync(path.join(ROOT, "scripts/design-artifact.mjs"), "utf8")
    const stub = /const STORYBOOK_STUB = `([^`]*)`/.exec(script)?.[1] ?? ""
    const exported = new Set([...stub.matchAll(/export const (\w+)/g)].map((m) => m[1]))
    const stories = readdirSync(path.join(ROOT, "packages/react/src"), { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".stories.tsx"))
      .map((f) => readFileSync(path.join(ROOT, "packages/react/src", f), "utf8"))
    const imported = stories.flatMap((s) => [...s.matchAll(/import \{([^}]*)\} from "storybook\/test"/g)].flatMap((m) => m[1].split(",").map((n) => n.trim()).filter(Boolean)))
    expect(imported).toContain("fireEvent")
    for (const name of new Set(imported)) expect(exported, name).toContain(name)
  })
})
