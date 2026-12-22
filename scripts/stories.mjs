// Loads every story outside Storybook and renders it on the server, for the HTML recipes in
// @tanksterai/css. Uses Vite (already the stories' toolchain) to load the .tsx story files, with the
// built @tanksterai/react swapped in for its sources, so a recipe is the published components' output.
import { readdirSync, statSync } from "node:fs"
import path from "node:path"

import { composeStories } from "@storybook/react"
import react from "@vitejs/plugin-react"
import { createElement } from "react"
import { renderToString } from "react-dom/server"
import { createServer } from "vite"

import { builtReact, REACT_SRC } from "./built-react.mjs"

export const ROOT = path.resolve(import.meta.dirname, "..")
export const STORY_ROOTS = [REACT_SRC, path.join(ROOT, "stories")]
// Play functions import trusted input from `#trusted-events`; outside the Vitest browser projects it is null.
export const TRUSTED_EVENTS_FALLBACK = path.join(ROOT, "stories/support/trusted-events.ts")

/**
 * A story's server markup as a recipe. A dialog's id must be unique on the page that uses it, so the
 * story's id is replaced with a placeholder, `{{dialog-id}}` (`{{dialog-id-2}}` and so on when a recipe
 * has more than one dialog), everywhere it is used: the dialog's id, the triggers' `commandfor`, and the
 * title's and description's ids and references. A chart (an `<svg>` named by its `{id}-title`) is the same,
 * with `{{chart-id}}` in its title's and description's ids and references. Whoever copies the recipe replaces
 * each placeholder.
 * @param {string} html
 */
export function recipeMarkup(html) {
  const dialogs = placeIds(html, "dialog-id", /<dialog\b[^>]*?\sid="([^"]+)"/g, "(?:-title|-description)?")
  return placeIds(dialogs, "chart-id", /<svg\b[^>]*?\saria-labelledby="([^"\s]+)-title"/g, "(?:-title|-desc)")
}

/**
 * Replaces each id `find` captures with a placeholder, in every attribute that uses it.
 * @param {string} html
 * @param {string} name the placeholder's name
 * @param {RegExp} find
 * @param {string} suffix a pattern for what may follow the id
 */
function placeIds(html, name, find, suffix) {
  const ids = [...new Set(Array.from(html.matchAll(find), (m) => m[1]))]
  let out = html
  ids.forEach((id, i) => {
    const placeholder = ids.length === 1 ? `{{${name}}}` : `{{${name}-${i + 1}}}`
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const uses = new RegExp(`(\\s(?:id|commandfor|aria-labelledby|aria-describedby)=")${escaped}(${suffix}")`, "g")
    out = out.replace(uses, `$1${placeholder}$2`)
  })
  return out
}

/**
 * The placeholders a recipe asks its user to fill in.
 * @param {string} html
 */
export function placeholders(html) {
  return [...new Set(html.match(/\{\{[\w-]+\}\}/g) ?? [])].sort()
}

/**
 * @param {string} dir
 * @returns {string[]}
 */
function walk(dir) {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const full = path.join(dir, name)
      /** @type {string[]} */
      const found = statSync(full).isDirectory() ? walk(full) : /\.stories\.tsx$/.test(name) ? [full] : []
      return found
    })
}

/** Every story file, sorted, so recipes come out in a stable order. */
export function storyFiles() {
  return STORY_ROOTS.flatMap(walk)
}

/**
 * What kind of recipe a story's title makes.
 * @param {string} title
 */
export function recipeKind(title) {
  if (title.startsWith("Patterns/Pages")) return "page"
  if (title.startsWith("Patterns/")) return "pattern"
  if (title.startsWith("Foundations/")) return "foundation"
  return "component"
}

/**
 * Renders every story with renderToString, without Storybook's decorators (the ambient backdrop and
 * the glass panel are how Storybook displays a story, not part of the markup a product copies).
 * Dialog and chart ids become placeholders (see recipeMarkup).
 * @returns {Promise<{ id: string, title: string, name: string, file: string, kind: string, surface: string, html: string }[]>}
 */
export async function renderAllStories() {
  const server = await createServer({
    configFile: false,
    root: ROOT,
    logLevel: "error",
    plugins: [builtReact(), react()],
    resolve: { alias: { "@": REACT_SRC, "#trusted-events": TRUSTED_EVENTS_FALLBACK } },
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: "custom",
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    const out = []
    for (const file of storyFiles()) {
      const mod = await server.ssrLoadModule(file)
      const composed = composeStories(/** @type {any} */ (mod))
      for (const Story of /** @type {any[]} */ (Object.values(composed))) {
        const surface = Story.parameters?.surface === "none" ? "own" : "glass"
        out.push({
          id: Story.id,
          title: mod.default.title,
          name: Story.storyName,
          file: path.relative(ROOT, file),
          kind: recipeKind(mod.default.title),
          surface,
          html: recipeMarkup(renderToString(createElement(Story))),
        })
      }
    }
    return out
  } finally {
    await server.close()
  }
}
