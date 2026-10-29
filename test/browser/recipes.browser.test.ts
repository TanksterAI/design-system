// Every HTML recipe in the built @tanksterai/css, styled only by the compiled stylesheet (no React,
// no Tailwind), through axe in the five display modes. A product that copies a recipe gets markup
// that already passed here.
import axe from "axe-core"
import { afterEach, expect, test } from "vitest"

import "@tanksterai/css/fonts.css"
import "@tanksterai/css/tankster.css"

import index from "../../packages/css/dist/recipes/recipes.json"

const files = import.meta.glob("../../packages/css/dist/recipes/*.html", { query: "?raw", import: "default", eager: true }) as Record<string, string>
const html = (file: string) => {
  const found = Object.entries(files).find(([p]) => p.endsWith(`/${file}`))
  if (!found) throw new Error(`${file} is missing from dist/recipes`)
  return found[1]
}

const BACKDROP = html("document.html").match(/<div data-slot="ambient-backdrop"[\s\S]*?<\/div><\/div>/)![0]
const stories = index.recipes.filter((r) => !["head", "jsonld", "document"].includes(r.kind))

afterEach(() => {
  document.body.innerHTML = ""
})

test("every story has a recipe to check", () => {
  expect(stories.length).toBeGreaterThan(30)
})

test.each(stories.map((r) => [r.id, r] as const))("%s has no axe violations", async (_id, recipe) => {
  document.documentElement.lang = "en-GB"
  // The page shell from document.html: the glow, then the recipe on glass unless it brings its own surface.
  const content = recipe.surface === "glass" ? `<div class="glass rounded-2xl p-6">${html(recipe.file)}</div>` : html(recipe.file)
  document.body.innerHTML = `<div class="relative isolate flex min-h-dvh items-center justify-center p-10">${BACKDROP}<div>${content}</div></div>`
  const results = await axe.run(document.body, {
    resultTypes: ["violations"],
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
    // A recipe is a fragment of a page: the page around it supplies the landmarks and the h1.
    rules: { region: { enabled: false }, "landmark-one-main": { enabled: false }, "page-has-heading-one": { enabled: false } },
  })
  const report = results.violations.map((v) => `${v.id}: ${v.help}\n  ${v.nodes.map((n) => `${n.target.join(" ")} ${n.failureSummary ?? ""}`).join("\n  ")}`)
  expect(report, `${recipe.file}`).toEqual([])
  // No style attribute anywhere a recipe renders.
  expect(document.body.querySelector("[style]")).toBeNull()
})
