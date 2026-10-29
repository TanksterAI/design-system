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
 * @returns {Promise<{ id: string, title: string, name: string, file: string, kind: string, surface: string, html: string }[]>}
 */
export async function renderAllStories() {
  const server = await createServer({
    configFile: false,
    root: ROOT,
    logLevel: "error",
    plugins: [builtReact(), react()],
    resolve: { alias: { "@": REACT_SRC } },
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
          html: renderToString(createElement(Story)),
        })
      }
    }
    return out
  } finally {
    await server.close()
  }
}
