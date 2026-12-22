// The design-system page's files (scripts/design-artifact.mjs) say what the built packages say, in the
// shape claude.ai's Design System type reads: every token valid and in one namespace, every role an
// alias of a primitive in both themes, and a card for every export. The bundles and previews are
// built by the script itself (npm run design-artifact), which fails on any of the checks it carries.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"

import { describe, expect, test, vi } from "vitest"

import ts from "typescript-api"

import { declarations, FAMILIES, familyReadme, omissionNote, releasedFamilies, releasePlan, sourceNotes, storyExports, storyNeeds, tokensJson, writeAll } from "../scripts/design-artifact.mjs"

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
        expect(storyExports(source), `${family.name}: ${story.file} ${story.name}`).toContain(story.name)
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

  test("releasedFamilies drops what the build lacks and keeps the rest", () => {
    const all = Object.fromEntries(FAMILIES.flatMap((f) => f.parts).map((part) => [part, {}]))
    expect(releasedFamilies({ components: all })).toEqual(FAMILIES)
    // A release from before Table existed: the family goes, nothing else changes.
    const tableParts = FAMILIES.find((f) => f.name === "Table")!.parts
    const withoutTable = Object.fromEntries(Object.entries(all).filter(([part]) => !tableParts.includes(part)))
    const names = releasedFamilies({ components: withoutTable }).map((f) => f.name)
    expect(names).not.toContain("Table")
    expect(names).toContain("Button")
    // A part added to an existing family after the release is trimmed, not a crash.
    const button = FAMILIES.find((f) => f.name === "Button")!
    const { [button.parts[1]]: _second, ...withoutSecond } = all
    expect(releasedFamilies({ components: withoutSecond }).find((f) => f.name === "Button")!.parts).toEqual([button.parts[0]])
  })

  test("a story the release lacks is dropped from its family and reported", () => {
    const all = Object.fromEntries(FAMILIES.flatMap((f) => f.parts).map((part) => [part, {}]))
    const real = (file: string) => readFileSync(path.join(ROOT, "packages/react/src/components", file), "utf8")
    // Positive control: with the repository's own stories, nothing is dropped.
    const full = releasePlan({ components: all }, real)
    expect(full.families).toEqual(FAMILIES)
    expect(full.omitted).toEqual({ families: [], parts: [], stories: [], rules: [] })
    // A release whose Button stories file lacks one story main has added since.
    const button = FAMILIES.find((f) => f.name === "Button")!
    const [kept, ...rest] = button.stories
    const dropped = rest[0]
    const source = (file: string) => (file === dropped.file ? real(file).replace(new RegExp(`export const ${dropped.name}\\b`), "const notExported") : real(file))
    const plan = releasePlan({ components: all }, source)
    const shown = plan.families.find((f) => f.name === "Button")!.stories.map((s) => s.name)
    expect(shown).toContain(kept.name)
    expect(shown).not.toContain(dropped.name)
    expect(plan.omitted.stories).toEqual([`Button: ${dropped.file} ${dropped.name}`])
    // The default reads the checkout's stories, so releasedFamilies trims the same way.
    expect(releasedFamilies({ components: all }, source).find((f) => f.name === "Button")!.stories.map((s) => s.name)).toEqual(shown)
  })

  test("a family the release has but none of whose stories it has is refused, not published empty", () => {
    const all = Object.fromEntries(FAMILIES.flatMap((f) => f.parts).map((part) => [part, {}]))
    const real = (file: string) => readFileSync(path.join(ROOT, "packages/react/src/components", file), "utf8")
    const button = FAMILIES.find((f) => f.name === "Button")!
    // The release has no such stories file at all.
    const missingFile = (file: string) => (file === button.stories[0].file ? undefined : real(file))
    expect(() => releasePlan({ components: all }, missingFile)).toThrow(/Button/)
    // Positive control: a family with no stories of its own (by design) is kept.
    const storyless = FAMILIES.find((f) => f.stories.length === 0)!
    expect(releasePlan({ components: all }, real).families.map((f) => f.name)).toContain(storyless.name)
  })

  test("a story that renders a part the release lacks is dropped, and a family left with none is refused", () => {
    const all = Object.fromEntries(FAMILIES.flatMap((f) => f.parts).map((part) => [part, {}]))
    const real = (file: string) => readFileSync(path.join(ROOT, "packages/react/src/components", file), "utf8")
    // buttonVariants is exported but Button is not: every Button story renders Button.
    const components = Object.fromEntries(Object.entries(all).filter(([part]) => part !== "Button"))
    expect(() => releasePlan({ components }, real)).toThrow(/Button: this build has none of its stories/)
  })

  test("a story is dropped for a part of another family, or one it reaches through a helper", () => {
    const all = Object.fromEntries(FAMILIES.flatMap((f) => f.parts).map((part) => [part, {}]))
    const real = (file: string) => readFileSync(path.join(ROOT, "packages/react/src/components", file), "utf8")
    const without = (part: string) => ({ components: Object.fromEntries(Object.entries(all).filter(([p]) => p !== part)) })
    // Label's own parts are all there, but its story puts an Input beside it.
    const noInput = without("Input")
    const label = FAMILIES.find((f) => f.stories.some((s) => s.name === "InputWithLabel") && !f.parts.includes("Input"))!
    const rest = label.stories.filter((s) => s.name !== "InputWithLabel")
    if (rest.length) expect(releasePlan(noInput, real).omitted.stories.join("\n")).toContain(`${label.name}: ${label.stories[0].file} InputWithLabel`)
    else expect(() => releasePlan(noInput, real)).toThrow(/none of its stories/)
    // AskForAPlan renders AskAndPlan, declared after other stories, which renders ContextPane.
    const floor = real("tankster/floor.stories.tsx")
    expect(storyNeeds(floor, "AskForAPlan")).toContain("ContextPane")
    // It is CommandBar's only story, so the family is refused rather than shown broken.
    expect(() => releasePlan(without("ContextPane"), real)).toThrow(/CommandBar: this build has none of its stories \(tankster\/floor\.stories\.tsx AskForAPlan\)/)
  })

  test("storyNeeds follows helpers and the meta, and leaves out types, text and the play function", () => {
    const source = `import { A, B as Bee, C, D, type E, F, G, H } from "./parts"
import { Icon } from "lucide-react"
const meta = { title: "A B C", component: G } satisfies Meta<typeof C>
export default meta
export const One: Story = { render: () => <Helper />, play: async () => { check(D) } }
function Helper() { return <Bee aria-label="C">C {map[H]}</Bee> }
const unused = <F />
export const Two: Story = { render: () => <A><Icon /></A> }
export const Three: Story = { args: { children: "D" } }
`
    expect(storyNeeds(source, "One")).toEqual(["B", "H"])
    expect(storyNeeds(source, "Two")).toEqual(["A"])
    // With no render of its own, a story is drawn by the meta's component.
    expect(storyNeeds(source, "Three")).toEqual(["G"])
  })

  test("storyNeeds counts what a namespace, default or package import is asked for, and refuses one used whole", () => {
    const source = (body: string) => `import * as Parts from "./button"
import type * as Types from "./badge"
import Whole from "./card"
import { Kbd } from "@tanksterai/react"
import * as React from "react"
export default { title: "x" }
${body}`
    expect(storyNeeds(source("export const S = { render: () => <Parts.Button size={Parts['SIZES']}>{React.version}</Parts.Button> }"), "S")).toEqual(["Button", "SIZES"])
    expect(storyNeeds(source("type T = Types.Badge\nexport const S = { render: () => <Whole><Kbd /></Whole> }"), "S")).toEqual(["Kbd", "default"])
    expect(() => storyNeeds(source("const { Button } = Parts\nexport const S = { render: () => <Button /> }"), "S")).toThrow(/story S: it uses all of the namespace import Parts/)
    // The release has buttonVariants but not Button, so a story that reaches it through the namespace goes.
    const all = Object.fromEntries(FAMILIES.flatMap((f) => f.parts).filter((p) => p !== "Button").map((part) => [part, {}]))
    const button = FAMILIES.find((f) => f.name === "Button")!
    const [kept, ...rest] = button.stories
    const file = source(`${rest.map((s) => `export const ${s.name} = { render: () => <Parts.Button /> }`).join("\n")}\nexport const ${kept.name} = { render: () => <p className={Parts.buttonVariants()} /> }`)
    const real = (f: string) => readFileSync(path.join(ROOT, "packages/react/src/components", f), "utf8")
    // Every other family's stories are left as they need nothing here.
    const plain = (f: string) => (f === kept.file ? file : storyExports(real(f)).map((n) => `export const ${n} = {}`).join("\n"))
    expect(releasePlan({ components: all }, plain).families.find((f) => f.name === "Button")!.stories).toEqual([kept])
  })

  test("storyNeeds sees a part used in helper data, a computed key, a base class or a destructured helper", () => {
    const source = `import { A, B, C, D, E } from "./parts"
const meta = { component: E, play: async () => { check(E) } }
export default meta
const rows = [{ component: A, play: B }]
const { inner: Inner } = { inner: C }
class Boxed extends D {}
export const Data = { render: () => rows.map((r) => <r.component />) }
export const Key = { render: () => show({ [A]: 1 }) }
export const Based = { render: () => <Boxed /> }
export const Taken = { render: () => <Inner /> }
`
    expect(storyNeeds(source, "Data")).toEqual(["A", "B"])
    expect(storyNeeds(source, "Key")).toEqual(["A"])
    expect(storyNeeds(source, "Based")).toEqual(["D"])
    expect(storyNeeds(source, "Taken")).toEqual(["C"])
  })

  test("only a real export is a story: not a comment, a string, a type or a re-export", () => {
    const source = `// export const Gone = {}
const text = "export const Quoted = {}"
type T = 1
const Local = { render: () => <A /> }
import { A } from "./a"
export { Local as Renamed, type T }
export { Other } from "./other.stories"
export type Shape = 1
export const Plain = {}, Second = {}
export function Fn() {}
`
    expect(storyExports(source).sort()).toEqual(["Fn", "Plain", "Renamed", "Second"])
    expect(storyNeeds(source, "Renamed")).toEqual(["A"])
    // A release that only mentions Sizes in a comment has no such story.
    const all = Object.fromEntries(FAMILIES.flatMap((f) => f.parts).map((part) => [part, {}]))
    const real = (f: string) => readFileSync(path.join(ROOT, "packages/react/src/components", f), "utf8")
    const file = FAMILIES.find((f) => f.name === "Button")!.stories[0].file
    const commented = (f: string) => (f === file ? real(f).replace("export const Sizes", "// export const Sizes was here\nconst Sizes") : real(f))
    expect(releasePlan({ components: all }, commented).omitted.stories).toEqual([`Button: ${file} Sizes`])
  })

  // The stories here need nothing, so only the rules are at stake.
  test("a rule that names a part the release lacks is left out and reported; the others stay", () => {
    const all = Object.fromEntries(FAMILIES.flatMap((f) => f.parts).map((part) => [part, {}]))
    const real = (f: string) => readFileSync(path.join(ROOT, "packages/react/src/components", f), "utf8")
    const plain = (f: string) => storyExports(real(f)).map((n) => `export const ${n} = {}`).join("\n")
    const without = (part: string) => releasePlan({ components: Object.fromEntries(Object.entries(all).filter(([p]) => p !== part)) }, plain)
    const plan = without("PageTitle")
    const site = plan.families.find((f) => f.name === "Site frame")!
    expect(site.rules).toHaveLength(2)
    expect(familyReadme(site)).not.toContain("PageTitle")
    expect(plan.omitted.rules).toEqual(["Site frame: One `PageTitle` (`h1`) per page."])
    expect(omissionNote(plan.omitted)).toContain("rule: Site frame: One `PageTitle`")
    // A part of another family counts too.
    expect(without("SettingRow").families.find((f) => f.name === "Switch")!.rules).toEqual([])
    // No summary names a part, or it would need the same.
    const parts = new Set(FAMILIES.flatMap((f) => f.parts))
    for (const f of FAMILIES) for (const m of f.summary.matchAll(/`([^`]+)`/g)) for (const n of m[1].match(/\w+/g) ?? []) expect(parts.has(n), `${f.name}: ${n}`).toBe(false)
  })

  test("a build that lacks what every preview is framed with is refused", () => {
    const all = Object.fromEntries(FAMILIES.flatMap((f) => f.parts).map((part) => [part, {}]))
    const { AmbientBackdrop: _gone, ...components } = all
    expect(() => releasePlan({ components })).toThrow(/its preview is built with AmbientBackdrop, which this build lacks/)
  })

  test("dropped families and parts are reported", () => {
    const all = Object.fromEntries(FAMILIES.flatMap((f) => f.parts).map((part) => [part, {}]))
    const real = (file: string) => readFileSync(path.join(ROOT, "packages/react/src/components", file), "utf8")
    const table = FAMILIES.find((f) => f.name === "Table")!
    const button = FAMILIES.find((f) => f.name === "Button")!
    const components = Object.fromEntries(Object.entries(all).filter(([part]) => !table.parts.includes(part) && part !== button.parts[1]))
    const plan = releasePlan({ components }, real)
    expect(plan.omitted.families).toEqual(["Table"])
    // Parts of a family that stays; a dropped family's parts are covered by its name.
    expect(plan.omitted.parts).toEqual([`Button: ${button.parts[1]}`])
    const note = omissionNote(plan.omitted)
    expect(note).toContain("Table")
    expect(note).toContain(button.parts[1])
    // Positive control: nothing dropped, nothing to say.
    expect(omissionNote(releasePlan({ components: all }, real).omitted)).toBe("")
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
  }, 30_000) // a full TypeScript program: over the 5 s default on a loaded machine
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

describe("writeAll", () => {
  const real = (file: string) => readFileSync(path.join(ROOT, "packages/react/src/components", file), "utf8")
  const button = FAMILIES.find((f) => f.name === "Button")!

  test("a failed run leaves no stale files in --out", async () => {
    const out = mkdtempSync(path.join(os.tmpdir(), "design-artifact-"))
    try {
      mkdirSync(path.join(out, "project"), { recursive: true })
      writeFileSync(path.join(out, "publish.json"), "{}")
      writeFileSync(path.join(out, "project/stale.txt"), "from the previous build")
      // A release with none of Button's stories: releasePlan refuses it.
      const storySource = (file: string) => (file === button.stories[0].file ? undefined : real(file))
      await expect(writeAll({ out, ref: "test", storySource })).rejects.toThrow(/Button/)
      expect(existsSync(path.join(out, "publish.json"))).toBe(false)
      expect(existsSync(path.join(out, "project/stale.txt"))).toBe(false)
    } finally {
      rmSync(out, { recursive: true, force: true })
    }
  }, 300_000)

  test("a run that cannot set up its workspace leaves nothing behind", async () => {
    const parent = mkdtempSync(path.join(os.tmpdir(), "design-artifact-"))
    try {
      const cache = path.join(parent, "cache")
      writeFileSync(cache, "a file where the directory should be")
      await expect(writeAll({ out: path.join(parent, "out"), ref: "test", cache })).rejects.toThrow(/EEXIST/)
      expect(readdirSync(parent)).toEqual(["cache"])
    } finally {
      rmSync(parent, { recursive: true, force: true })
    }
  })

  test("a run that fails cannot take files out of one that is still writing", async () => {
    const parent = mkdtempSync(path.join(os.tmpdir(), "design-artifact-"))
    const out = path.join(parent, "out")
    try {
      const first = writeAll({ out, ref: "test" })
      const storySource = (file: string) => (file === button.stories[0].file ? undefined : real(file))
      await new Promise((done) => setTimeout(done, 200)) // the first run is writing by now
      await expect(writeAll({ out, ref: "test", storySource })).rejects.toThrow(/Button/)
      const { files } = await first
      expect(Object.keys(files).filter((f) => !existsSync(path.join(out, "project", f)))).toEqual([])
      // Neither run leaves its workspace behind.
      expect(readdirSync(parent)).toEqual(["out"])
    } finally {
      rmSync(parent, { recursive: true, force: true })
    }
  }, 300_000)

  test("what the build leaves out is printed and recorded in publish.json", async () => {
    const out = mkdtempSync(path.join(os.tmpdir(), "design-artifact-"))
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    try {
      const dropped = button.stories[1]
      const storySource = (file: string) => (file === dropped.file ? real(file).replace(new RegExp(`export const ${dropped.name}\\b`), "const notExported") : real(file))
      const publish = await writeAll({ out, ref: "test", storySource })
      const expected = [`Button: ${dropped.file} ${dropped.name}`]
      expect(publish.omitted.stories).toEqual(expected)
      expect(JSON.parse(readFileSync(path.join(out, "publish.json"), "utf8")).omitted).toEqual({ families: [], parts: [], stories: expected, rules: [] })
      expect(warn.mock.calls.map((c) => String(c[0])).join("\n")).toContain(`${dropped.file} ${dropped.name}`)
    } finally {
      warn.mockRestore()
      rmSync(out, { recursive: true, force: true })
    }
  }, 300_000)
})
