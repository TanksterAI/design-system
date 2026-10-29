// Builds dist/: ES modules and type declarations, one file per source file, with TypeScript.
// Stories are left out. Relative imports are written with their .ts/.tsx extension in the source and
// rewritten to .js here, so the output is plain ESM that Node and every bundler can load.
// TypeScript rewrites them in the .js files (rewriteRelativeImportExtensions) but keeps the source
// extensions in the .d.ts files, which TypeScript before 5.0 and some declaration tooling cannot
// resolve, so the declarations are rewritten to .js as well.
import { execFileSync } from "node:child_process"
import { createRequire } from "node:module"
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const dist = path.join(root, "dist")
const require = createRequire(import.meta.url)
const tsc = path.join(path.dirname(require.resolve("typescript/package.json")), "bin", "tsc")

/**
 * A declaration file with its relative .ts/.tsx specifiers pointing at the emitted .js files.
 * @param {string} text
 */
export function jsSpecifiers(text) {
  return text.replace(/((?:from|import)\s*\(?\s*["'])(\.{1,2}\/[^"']+?)\.tsx?(["'])/g, "$1$2.js$3")
}

/**
 * @param {string} dir
 * @returns {string[]}
 */
function declarations(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    return statSync(full).isDirectory() ? declarations(full) : name.endsWith(".d.ts") ? [full] : []
  })
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  rmSync(dist, { recursive: true, force: true })
  execFileSync(process.execPath, [tsc, "-p", path.join(root, "tsconfig.build.json")], { stdio: "inherit" })
  for (const file of declarations(dist)) writeFileSync(file, jsSpecifiers(readFileSync(file, "utf8")))
  console.log("built @tanksterai/react")
}
