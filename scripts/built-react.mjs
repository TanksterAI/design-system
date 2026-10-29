// A Vite plugin that makes stories render the BUILT @tanksterai/react (packages/react/dist) instead
// of its sources, so the story tests, the visual tests, the server-rendering gate and the HTML recipes
// all exercise exactly what is published. Stories keep importing components by relative path (or the
// `@/` alias); only the resolution changes. Storybook's own dev server and build do not use it.
import { existsSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
export const REACT_SRC = path.join(root, "packages/react/src")
export const REACT_DIST = path.join(root, "packages/react/dist")

/**
 * packages/react/src/x/y.tsx -> packages/react/dist/x/y.js, or null for anything else.
 * @param {string} file
 * @returns {string | null}
 */
export function builtFile(file) {
  const clean = file.split("?")[0]
  if (!clean.startsWith(REACT_SRC + path.sep) || /\.stories\.tsx?$/.test(clean)) return null
  return path.join(REACT_DIST, path.relative(REACT_SRC, clean)).replace(/\.tsx?$/, ".js")
}

/** @returns {import("vite").Plugin} */
export function builtReact() {
  return {
    name: "tankster:built-react",
    enforce: "pre",
    /**
     * @this {import("vite").Rollup.PluginContext}
     * @param {string} source
     * @param {string | undefined} importer
     * @param {any} options
     */
    async resolveId(source, importer, options) {
      if (!importer || importer.includes("/node_modules/") || importer.startsWith(REACT_DIST)) return null
      if (!source.startsWith(".") && !source.startsWith("@/")) return null
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true })
      if (!resolved) return null
      const built = builtFile(resolved.id)
      if (!built) return null
      if (!existsSync(built)) {
        throw new Error(`${built} is missing: run \`npm run build\` before the tests (they run on the built packages).`)
      }
      return built
    },
  }
}
