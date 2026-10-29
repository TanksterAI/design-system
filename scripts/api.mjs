// Generates api/public-api.json: everything a product can depend on, read from the BUILT packages.
//
//   tokens      every custom property in @tanksterai/tokens (tokens.css) and its --tk-* aliases
//   classes     every class selector in @tanksterai/css's compiled tankster.css (recipes copy them)
//   slots       every data-slot value in the recipes (theme.css and products style by them)
//   recipes     every recipe id in recipes.json
//   components  every export of @tanksterai/react; for components, every prop (React's own DOM
//               attributes left out) with its string-literal values
//
// Removing or renaming any of these is a breaking change: scripts/breaking.mjs fails a pull request
// that does so without a `major` changeset.
//
// Why not API Extractor: it does run against TypeScript 7.0.2's declarations (it bundles its own
// TypeScript 5.9.3), but it reports declarations as written, not the flattened props of
// `ButtonPrimitive.Props & VariantProps<…>`, and knows nothing of tokens, CSS classes or recipes.
// TypeScript 7.0.2 ships only an `unstable/` API, so the props are read with the TypeScript 5.9.3
// compiler API (the `typescript-api` alias), which is what API Extractor itself uses.
//
// Usage: node scripts/api.mjs           write api/public-api.json
//        node scripts/api.mjs --check   fail if the committed file differs from the built packages
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"

import ts from "typescript-api"

const ROOT = path.resolve(import.meta.dirname, "..")
export const API_FILE = path.join(ROOT, "api/public-api.json")
const read = (/** @type {string} */ p) => readFileSync(path.join(ROOT, p), "utf8")

/** @param {string} css */
function customProperties(css) {
  return [...new Set(Array.from(css.matchAll(/(--[\w-]+)\s*:/g), (m) => m[1]))].sort()
}

/**
 * Every class a stylesheet defines, unescaped (`hover\:bg-accent` is the class `hover:bg-accent`).
 * @param {string} css
 */
export function classesIn(css) {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, "")
  /** @type {Set<string>} */
  const found = new Set()
  for (const m of body.matchAll(/\.((?:\\.|[\w-])+)/g)) {
    const name = m[1].replace(/\\(.)/g, "$1")
    // Numbers in values (0.5rem, 1.4) are not classes.
    if (/^\d/.test(name)) continue
    found.add(name)
  }
  return [...found].sort()
}

/** The props of every component exported by the built @tanksterai/react. */
function components() {
  const entry = path.join(ROOT, "packages/react/dist/index.d.ts")
  const program = ts.createProgram([entry], {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
  })
  const checker = program.getTypeChecker()
  const source = program.getSourceFile(entry)
  if (!source) throw new Error(`cannot read ${entry}`)
  const moduleSymbol = checker.getSymbolAtLocation(source)
  if (!moduleSymbol) throw new Error("the entry point has no exports")
  /** @type {Record<string, any>} */
  const out = {}
  for (const exported of checker.getExportsOfModule(moduleSymbol).sort((a, b) => a.name.localeCompare(b.name))) {
    const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported
    const decl = symbol.valueDeclaration ?? symbol.declarations?.[0]
    if (!decl) continue
    const type = checker.getTypeOfSymbolAtLocation(symbol, decl)
    const signature = type.getCallSignatures()[0]
    const isComponent = /^[A-Z]/.test(exported.name) && !!signature
    if (!isComponent) {
      out[exported.name] = { kind: signature ? "function" : "value" }
      continue
    }
    /** @type {Record<string, { optional: boolean, values?: string[], type?: string }>} */
    const props = {}
    const param = signature.getParameters()[0]
    if (param) {
      const propsType = checker.getTypeOfSymbolAtLocation(param, decl)
      for (const prop of checker.getPropertiesOfType(propsType)) {
        const declarations = prop.declarations ?? []
        // React's own DOM and ARIA attributes are the platform's API, not ours.
        if (declarations.length && declarations.every((d) => /[\\/]@types[\\/]react[\\/]/.test(d.getSourceFile().fileName))) continue
        const propType = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(prop, decl))
        const parts = propType.isUnion() ? propType.types : [propType]
        const literals = parts.filter((t) => t.isStringLiteral()).map((t) => /** @type {ts.StringLiteralType} */ (t).value)
        const optional = (prop.flags & ts.SymbolFlags.Optional) !== 0
        props[prop.name] = literals.length && literals.length === parts.length ? { optional, values: literals.sort() } : { optional }
      }
    }
    out[exported.name] = {
      kind: "component",
      props: Object.fromEntries(Object.entries(props).sort(([a], [b]) => a.localeCompare(b))),
    }
  }
  return out
}

export function generate() {
  for (const p of ["packages/tokens/dist/tokens.css", "packages/css/dist/tankster.css", "packages/react/dist/index.d.ts"]) {
    if (!existsSync(path.join(ROOT, p))) throw new Error(`${p} is missing: run npm run build first`)
  }
  const recipes = JSON.parse(read("packages/css/dist/recipes/recipes.json")).recipes
  /** @type {Set<string>} */
  const slots = new Set()
  for (const r of recipes) {
    for (const m of read(`packages/css/dist/recipes/${r.file}`).matchAll(/data-slot="([^"]+)"/g)) slots.add(m[1])
  }
  const api = {
    $comment:
      "Generated by scripts/api.mjs from the built packages. Do not edit. Removing or renaming anything here needs a major changeset.",
    tokens: {
      "@tanksterai/tokens/tokens.css": customProperties(read("packages/tokens/dist/tokens.css")),
      "@tanksterai/tokens/tankster.css": customProperties(read("packages/tokens/dist/tankster.css")),
    },
    classes: classesIn(read("packages/css/dist/tankster.css")),
    slots: [...slots].sort(),
    recipes: recipes.map((/** @type {{ id: string }} */ r) => r.id).sort(),
    components: components(),
  }
  return `${JSON.stringify(api, null, 2)}\n`
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const fresh = generate()
  if (process.argv.includes("--check")) {
    const committed = existsSync(API_FILE) ? readFileSync(API_FILE, "utf8") : ""
    if (committed !== fresh) {
      console.error("::error file=api/public-api.json::api/public-api.json does not match the built packages. Run npm run build and commit it.")
      process.exit(1)
    }
    console.log("api/public-api.json matches the built packages")
  } else {
    mkdirSync(path.dirname(API_FILE), { recursive: true })
    writeFileSync(API_FILE, fresh)
    const api = JSON.parse(fresh)
    console.log(
      `wrote api/public-api.json: ${api.tokens["@tanksterai/tokens/tokens.css"].length} tokens, ${api.classes.length} classes, ${api.recipes.length} recipes, ${Object.keys(api.components).length} exports`,
    )
  }
}
