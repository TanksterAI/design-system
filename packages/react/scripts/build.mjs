// Builds dist/: ES modules and type declarations, one file per source file, with TypeScript.
// Stories are left out. Relative imports are written with their .ts/.tsx extension in the source and
// rewritten to .js here, so the output is plain ESM that Node and every bundler can load.
import { execFileSync } from "node:child_process"
import { createRequire } from "node:module"
import { rmSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const require = createRequire(import.meta.url)
const tsc = path.join(path.dirname(require.resolve("typescript/package.json")), "bin", "tsc")

rmSync(path.join(root, "dist"), { recursive: true, force: true })
execFileSync(process.execPath, [tsc, "-p", path.join(root, "tsconfig.build.json")], { stdio: "inherit" })
console.log("built @tanksterai/react")
