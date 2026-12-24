// Generated files are what the built packages say they are: api/public-api.json (the breaking-change
// baseline) and AGENTS.md. Also unit-tests the two pull-request gates' logic.
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

import { generate as agents, TARGETS } from "../scripts/agents.mjs"
import { API_FILE, classesIn, generate as api } from "../scripts/api.mjs"
import { removals } from "../scripts/breaking.mjs"
import { evaluate, isVersionPr } from "../scripts/changeset-check.mjs"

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
    expect(parsed.recipes).toContain("patterns-approval--waiting")
    expect(parsed.recipes).toContain("patterns-approval--failed")
    for (const name of ["Dialog", "DialogContent", "Meter", "Steps", "Step", "Field", "FieldError", "Button", "Outcome"]) {
      expect(parsed.components[name]?.kind, name).toBe("component")
    }
    expect(parsed.components.Button.props.variant.values).toContain("destructive-solid")
    expect(parsed.components.Badge.props.orbit).toEqual({ optional: true })
    expect(parsed.components.Dialog.props.id, "every dialog needs its own id").toEqual({ optional: false })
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
  // Where a look belongs, and how a flow ends: the rules that keep products from growing CSS of their own.
  for (const rule of ["Looks belong to the design system, behaviour to the product", "Every flow ends on an outcome", "`Patterns/Approval`", "An outcome is a heading", "move focus to its heading", "waits at least 20 seconds"]) {
    expect(fresh, rule).toContain(rule)
  }
  // The usage rules that live in the components' contracts, not in their props.
  for (const rule of [
    "Name every meter",
    "Wire every field error",
    "`aria-invalid=\"true\"`",
    "`aria-describedby`",
    "starts on the safe choice",
    "`autoFocus`",
    '<form method=\"post\"',
    "Every dialog id is unique on the page",
    "`{{dialog-id}}`",
    "Every chart id is unique on the page",
    "`{{chart-id}}`",
    "Pick the head recipe",
    "`jsonLd()`",
    "No `style` prop",
    "`surface-raised`",
    "Clickable means the pointer",
    "`cursor: not-allowed`",
    "`pointer-events: none`",
    "`{{assets}}/favicon.svg`",
    "`dist/favicon.svg`",
    "`img-src 'self'`",
    "A submitting form says so",
    '`aria-busy=\"true\"`',
    '`aria-disabled=\"true\"`',
    "`pageshow`",
    "`event.persisted`",
    '`role=\"status\"`',
  ]) {
    expect(fresh, rule).toContain(rule)
  }
  // Rule 3 forbids inline styles, so no component may offer a style prop.
  for (const [name, info] of Object.entries(parsed.components) as [string, { props?: Record<string, unknown> }][]) {
    expect(Object.keys(info.props ?? {}), name).not.toContain("style")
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
  test("exempts only the Version packages pull request: release.yml's branch, opened by the Actions bot", () => {
    expect(isVersionPr("changeset-release/main", "github-actions[bot]")).toBe(true)
    expect(isVersionPr("changeset-release/main", "someone")).toBe(false)
    expect(isVersionPr("changeset-release/sneaky", "github-actions[bot]")).toBe(false)
    expect(isVersionPr("feat/x", "github-actions[bot]")).toBe(false)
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
  test("show the integrity release.yml checked, keyed by package spec as its integrity.json is", () => {
    // 1.0.0's notes said "not checked" for every package: release.yml keys integrity.json by spec.
    const text = notes("1.0.0", "abc  tanksterai-css-1.0.0.tgz\n", { "@tanksterai/css@1.0.0": "sha512-xyz", "@tanksterai/css@0.9.0": "sha512-old" })
    expect(text).toContain("| `@tanksterai/css@1.0.0` | `tanksterai-css-1.0.0.tgz` | `abc` | `sha512-xyz` |")
    // The release job's step that writes integrity.json, and only that step: the key is the spec.
    const release = readFileSync(path.join(ROOT, ".github/workflows/release.yml"), "utf8")
    const start = release.indexOf("- name: The published tarballs, from the registry")
    expect(start).toBeGreaterThan(0)
    const step = release.slice(start, release.indexOf("- name:", start + 1))
    expect(step).toContain('spec="@tanksterai/${name}@${VERSION}"')
    expect(step).toMatch(/node -e '[^']*release-assets\/integrity\.json[^']*j\[process\.argv\[1\]\]=process\.argv\[2\][^']*' "\$spec" "\$remote"/)
  })
  test("the Version packages pull request says what merging it releases, with the changelog", async () => {
    const { versionPrBody } = await import("../scripts/release-notes.mjs")
    const body = versionPrBody("1.0.0", {
      "@tanksterai/tokens": "",
      "@tanksterai/css": "# @tanksterai/css\n\n## 1.0.0\n\n### Major Changes\n\n- First release\n",
      "@tanksterai/react": "",
    })
    expect(body).toContain("`@tanksterai/tokens`, `@tanksterai/css`, `@tanksterai/react` **1.0.0**")
    expect(body).toContain("- First release")
    expect(versionPrBody("1.1.0-next.0", { "@tanksterai/tokens": "", "@tanksterai/css": "", "@tanksterai/react": "" })).toContain("`next` dist-tag")
  })
  test("collect every package's entry, so a release that changes only one of the group says what changed", async () => {
    // 1.0.1 changed only @tanksterai/react: its notes and pull request said "No changes in this release."
    const { changes, notes, versionPrBody } = await import("../scripts/release-notes.mjs")
    const changelogs = {
      "@tanksterai/tokens": "# @tanksterai/tokens\n\n## 1.0.1\n\nNo changes in this release.\n\n## 1.0.0\n\n- old\n",
      "@tanksterai/css": "# @tanksterai/css\n\n## 1.0.1\n\nNo changes in this release.\n",
      "@tanksterai/react": "# @tanksterai/react\n\n## 1.0.1\n\n### Patch Changes\n\n- 1244ff7: Update lucide-react.\n- @tanksterai/css@1.0.1\n\n## 1.0.0\n\n- old\n",
    }
    const text = changes("1.0.1", changelogs)
    expect(text).toBe("### @tanksterai/react\n\n#### Patch Changes\n\n- 1244ff7: Update lucide-react.\n- @tanksterai/css@1.0.1")
    for (const out of [notes("1.0.1", "", {}, changelogs), versionPrBody("1.0.1", changelogs)]) {
      expect(out).toContain("- 1244ff7: Update lucide-react.")
      expect(out).not.toContain("No changes in this release.")
      expect(out).not.toContain("- old")
    }
    // Two packages with entries: each under its own heading, in the group's order.
    const both = changes("1.0.1", { ...changelogs, "@tanksterai/tokens": "## 1.0.1\n\n### Patch Changes\n\n- tokens fix\n" })
    expect(both.indexOf("### @tanksterai/tokens")).toBeLessThan(both.indexOf("### @tanksterai/react"))
    expect(both).toContain("#### Patch Changes\n\n- tokens fix")
    // A changeset naming several packages is written into each of their changelogs: show it once, under
    // the first package, and drop a heading it leaves empty (1.0.0's notes repeated "First release").
    const first = "- 5019045: First release of all three.\n\n  A second paragraph."
    const shared = changes("1.0.0", {
      "@tanksterai/tokens": `## 1.0.0\n\n### Major Changes\n\n${first}\n`,
      "@tanksterai/css": `## 1.0.0\n\n### Major Changes\n\n${first}\n\n### Patch Changes\n\n- Updated dependencies [5019045]\n  - @tanksterai/tokens@1.0.0\n`,
      "@tanksterai/react": `## 1.0.0\n\n### Major Changes\n\n${first}\n`,
    })
    expect(shared).toBe(
      `### @tanksterai/tokens\n\n#### Major Changes\n\n${first}\n\n### @tanksterai/css\n\n#### Patch Changes\n\n- Updated dependencies [5019045]\n  - @tanksterai/tokens@1.0.0`,
    )
    // The real layout survives: entries back to back, a blank line after each heading.
    expect(changes("1.0.1", { ...changelogs, "@tanksterai/react": "## 1.0.1\n\n### Patch Changes\n\n- a\n- b\n\n### Minor Changes\n\n- c\n" })).toBe(
      "### @tanksterai/react\n\n#### Patch Changes\n\n- a\n- b\n\n#### Minor Changes\n\n- c",
    )
    // None: the fallback.
    expect(notes("1.0.1", "", {}, { "@tanksterai/tokens": "", "@tanksterai/css": "", "@tanksterai/react": "" })).toContain("_No changelog entry._")
  })
})
