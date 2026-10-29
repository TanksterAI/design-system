// Generated files are what the built packages say they are: api/public-api.json (the breaking-change
// baseline) and AGENTS.md. Also unit-tests the two pull-request gates' logic.
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

import { generate as agents, TARGETS } from "../scripts/agents.mjs"
import { API_FILE, classesIn, generate as api } from "../scripts/api.mjs"
import { removals } from "../scripts/breaking.mjs"
import { evaluate } from "../scripts/changeset-check.mjs"

const ROOT = path.resolve(import.meta.dirname, "..")

describe("api/public-api.json", () => {
  const committed = readFileSync(API_FILE, "utf8")
  const parsed = JSON.parse(committed)

  test("matches the built packages", () => {
    expect(committed).toBe(api())
  })

  test("lists every token, class, recipe, component and prop", () => {
    expect(parsed.tokens["@tanksterai/tokens/tokens.css"]).toContain("--surface-raised")
    expect(parsed.tokens["@tanksterai/tokens/tankster.css"]).toContain("--tk-accent")
    expect(parsed.classes).toContain("glass")
    expect(parsed.classes).toContain("orbit")
    expect(parsed.recipes).toContain("components-dialog--confirm")
    for (const name of ["Dialog", "DialogContent", "Meter", "Steps", "Step", "Field", "FieldError", "Button"]) {
      expect(parsed.components[name]?.kind, name).toBe("component")
    }
    expect(parsed.components.Button.props.variant.values).toContain("destructive-solid")
    expect(parsed.components.Badge.props.orbit).toEqual({ optional: true })
  })

  test("unescapes class names", () => {
    expect(classesIn(".hover\\:bg-accent:hover{x:1}.w-\\[420px\\]{y:2}.a{z:0.5}")).toEqual(["a", "hover:bg-accent", "w-[420px]"])
  })
})

test("AGENTS.md is current, in both packages, and covers every token, component and recipe", () => {
  const fresh = agents()
  const parsed = JSON.parse(readFileSync(API_FILE, "utf8"))
  for (const target of TARGETS) expect(readFileSync(path.join(ROOT, target), "utf8"), target).toBe(fresh)
  for (const token of parsed.tokens["@tanksterai/tokens/tokens.css"]) expect(fresh, token).toContain(`\`${token}\``)
  for (const name of Object.keys(parsed.components)) expect(fresh, name).toContain(name)
  for (const id of parsed.recipes) expect(fresh, id).toContain(`\`${id}\``)
  for (const rule of ["Glass always", "No raw colours", "No inline `style`", "Worker pages use the recipes", "private or public", 'lang="en-GB"']) {
    expect(fresh).toContain(rule)
  }
})

describe("the breaking-change gate", () => {
  const before = {
    tokens: { "t.css": ["--a", "--b"] },
    classes: ["glass", "orbit"],
    slots: ["button"],
    recipes: ["x"],
    components: { Button: { kind: "component", props: { variant: { optional: true, values: ["default", "ghost"] }, size: { optional: true } } } },
  }

  test("sees nothing when only additions were made", () => {
    const after = structuredClone(before)
    after.classes.push("new")
    after.components.Button.props.variant.values.push("solid")
    expect(Object.values(removals(before, after)).flat()).toEqual([])
  })

  test("catches a removed token, class, slot, recipe, export, prop and value, by package", () => {
    const after = {
      tokens: { "t.css": ["--a"] },
      classes: ["glass"],
      slots: [],
      recipes: [],
      components: { Button: { kind: "component", props: { variant: { optional: false, values: ["default"] } } } },
    }
    const r = removals(before, after)
    expect(r["@tanksterai/tokens"]).toEqual(["token --b (t.css)"])
    expect(r["@tanksterai/css"]).toEqual(["class .orbit", 'data-slot="button"', "recipe x"])
    expect(r["@tanksterai/react"]).toEqual(['value Button.variant="ghost"', "prop Button.variant became required", "prop Button.size"])
  })
})

describe("the Changesets check", () => {
  test("needs a changeset when packages/ changes", () => {
    expect(evaluate([{ status: "M", file: "packages/react/src/components/ui/button.tsx" }])).toMatchObject({ needs: true, has: false })
  })
  test("is satisfied by an added changeset, not an edited README", () => {
    expect(evaluate([{ status: "M", file: "packages/css/src/theme.css" }, { status: "A", file: ".changeset/brave-owls.md" }]).has).toBe(true)
    expect(evaluate([{ status: "M", file: "packages/css/src/theme.css" }, { status: "M", file: ".changeset/README.md" }]).has).toBe(false)
  })
  test("needs nothing when packages/ is untouched", () => {
    expect(evaluate([{ status: "M", file: "README.md" }]).needs).toBe(false)
  })
})

describe("release notes", async () => {
  const { notes, section } = await import("../scripts/release-notes.mjs")
  test("take the version's changelog section and list every package's checksums", () => {
    expect(section("# x\n\n## 1.1.0\n\n- b\n\n## 1.0.0\n\n- a\n", "1.0.0")).toBe("- a")
    expect(section("# x\n\n## 1.1.0\n\n- b\n\n## 1.0.0\n\n- a\n", "1.1.0")).toBe("- b")
    const text = notes("1.0.0", "abc  tanksterai-css-1.0.0.tgz\n", { "@tanksterai/css": "sha512-xyz" })
    expect(text).toContain("| `@tanksterai/css@1.0.0` | `tanksterai-css-1.0.0.tgz` | `abc` | `sha512-xyz` |")
    expect(text).toContain("`@tanksterai/react@1.0.0`")
    expect(notes("1.1.0-next.0", "")).toContain("`next` dist-tag")
  })
})
