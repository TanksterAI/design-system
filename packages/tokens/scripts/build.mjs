// Builds dist/ from tokens/ with Style Dictionary. One DTCG 2025.10 source, every output generated:
//
//   dist/tokens.css    The Ember Glass names (shadcn/ui's, plus the glass and Tankster roles) and the
//                      shared scales, for dark (the default) and light.
//   dist/tankster.css  The --tk-* migration aliases (the names TanksterAI/design-tokens used), written
//                      as literal values in every theme block, never as var() on :root, so a theme set
//                      on any element re-resolves them there.
//   dist/tokens.json   The same values, resolved, for tests, agents and design tools.
//   dist/SHA256SUMS    Hashes of the three, so a product can pin the exact build.
//
// Themes switch on any element: the `.dark` / `.light` classes or `[data-theme="dark" | "light"]`.
// With neither, dark applies unless the system asks for light.
//
// Usage: node scripts/build.mjs [output directory, default dist/]
import { createHash } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"

import StyleDictionary from "style-dictionary"

const root = path.resolve(import.meta.dirname, "..")
const EXT = "ai.tankster"

/**
 * A token as Style Dictionary resolves it.
 * @typedef {{ path: string[], $value: any, $description?: string, $extensions?: Record<string, any>,
 *   original?: { $value?: any, $description?: string, $extensions?: Record<string, any> } }} Token
 */

/**
 * The CSS custom property a token is emitted as.
 * @param {Token} token
 * @returns {string}
 */
export function cssName(token) {
  const custom = token.$extensions?.[EXT]?.cssName ?? token.original?.$extensions?.[EXT]?.cssName
  if (custom) return custom
  const [group, ...rest] = token.path
  if (group === "role") return `--${rest.join("-")}`
  if (group === "tk") return `--tk-${rest.join("-")}`
  return `--${token.path.join("-")}`
}

/** @param {number} n */
const num = (n) => String(Number(n.toFixed(6)))

/**
 * Every token by its dotted path, so an alias can find the token it points at.
 * @type {Map<string, Token>}
 */
const byPath = new Map()

/**
 * The tankster extension of a token, following aliases to the token they point at.
 * @param {Token} token
 * @param {number} [seen]
 * @returns {{ cssName?: string, cssValue?: string } | undefined}
 */
function extension(token, seen = 0) {
  const own = token.$extensions?.[EXT] ?? token.original?.$extensions?.[EXT]
  if (own) return own
  const ref = /^\{([^}]+)\}$/.exec(String(token.original?.$value ?? ""))?.[1]
  const target = ref ? byPath.get(ref) : undefined
  return target && seen < 10 ? extension(target, seen + 1) : undefined
}

/**
 * A resolved DTCG value as CSS. The type comes from the value's shape, so aliases need no $type.
 * @param {Token} token
 * @returns {string}
 */
export function cssValue(token) {
  const override = extension(token)?.cssValue
  if (override) return override
  const v = token.$value
  if (Array.isArray(v) && v.every((x) => typeof x === "number") && v.length === 4) {
    return `cubic-bezier(${v.map(num).join(", ")})`
  }
  if (Array.isArray(v)) return v.map((/** @type {string} */ f) => (/[\s]/.test(f) ? `"${f}"` : f)).join(", ")
  if (v && typeof v === "object" && "colorSpace" in v) {
    if (v.colorSpace !== "oklch") throw new Error(`${token.path.join(".")}: only oklch colours are allowed`)
    const [l, c, h] = v.components
    const alpha = v.alpha === undefined || v.alpha === 1 ? "" : ` / ${num(v.alpha)}`
    return `oklch(${num(l)} ${num(c)} ${num(h)}${alpha})`
  }
  if (v && typeof v === "object" && "unit" in v) return `${num(v.value)}${v.unit}`
  if (typeof v === "number") return num(v)
  if (typeof v === "string") return v
  throw new Error(`${token.path.join(".")}: cannot write ${JSON.stringify(v)} as CSS`)
}

/**
 * @param {"dark" | "light"} theme
 * @returns {Promise<Token[]>}
 */
async function resolve(theme) {
  const sd = new StyleDictionary({
    source: [
      path.join(root, "tokens/*.tokens.json"),
      path.join(root, `tokens/themes/${theme}.tokens.json`),
      path.join(root, "tokens/aliases/*.tokens.json"),
    ],
    usesDtcg: true,
    log: { verbosity: "silent", warnings: "disabled" },
    platforms: { css: { transforms: [] } },
  })
  const dictionary = await sd.getPlatformTokens("css")
  for (const token of /** @type {Token[]} */ (dictionary.allTokens)) byPath.set(token.path.join("."), token)
  return /** @type {Token[]} */ (dictionary.allTokens)
}

/** @param {Token} t */
const isColour = (t) => t.$value && typeof t.$value === "object" && "colorSpace" in t.$value

/** @param {Token[]} tokens */
function split(tokens) {
  const shared = tokens.filter((t) => t.path[0] !== "color" && t.path[0] !== "role" && t.path[0] !== "tk")
  const roles = tokens.filter((t) => t.path[0] === "role")
  const tkShared = tokens.filter((t) => t.path[0] === "tk" && !isColour(t))
  const tkRoles = tokens.filter((t) => t.path[0] === "tk" && isColour(t))
  return { shared, roles, tkShared, tkRoles }
}

const dark = split(await resolve("dark"))
const light = split(await resolve("light"))

for (const key of /** @type {const} */ (["roles", "tkRoles"])) {
  if (dark[key].map(cssName).join() !== light[key].map(cssName).join()) {
    throw new Error(`dark and light must define the same ${key}, in the same order`)
  }
}

/**
 * @param {Token[]} tokens
 * @param {string} [indent]
 */
const decls = (tokens, indent = "  ") => tokens.map((t) => `${indent}${cssName(t)}: ${cssValue(t)};`).join("\n")

// The selectors every output uses. `:root` gets dark unless the system prefers light; the classes and
// data-theme force a theme on any element, and a nested one wins because it is nearer.
const DARK = ':root,\n.dark,\n[data-theme="dark"]'
const MEDIA_LIGHT = ':root:not(.dark):not([data-theme="dark"])'
const LIGHT = '.light,\n[data-theme="light"]'

/**
 * @param {string} header
 * @param {Token[]} sharedTokens
 * @param {Token[]} darkTokens
 * @param {Token[]} lightTokens
 * @param {boolean} colorScheme
 */
function themed(header, sharedTokens, darkTokens, lightTokens, colorScheme) {
  /** @param {string} s @param {string} [indent] */
  const scheme = (s, indent = "  ") => (colorScheme ? `${indent}color-scheme: ${s};\n` : "")
  return `${header}
:root {
${decls(sharedTokens)}
}

${DARK} {
${scheme("dark")}${decls(darkTokens)}
}

@media (prefers-color-scheme: light) {
  ${MEDIA_LIGHT} {
${scheme("light", "    ")}${decls(lightTokens, "    ")}
  }
}

${LIGHT} {
${scheme("light")}${decls(lightTokens)}
}
`
}

const tokensCss = themed(
  "/* @tanksterai/tokens: Ember Glass. Generated from tokens/ by scripts/build.mjs with Style Dictionary. Do not edit. */",
  dark.shared,
  dark.roles,
  light.roles,
  true,
)

// color-scheme is set here too, as design-tokens' tankster.css did, so a product that loads only this
// file (the migration path) keeps dark scrollbars and form controls. Harmless next to tokens.css.
const tanksterCss = themed(
  "/* @tanksterai/tokens: --tk-* migration aliases, as literal values in every theme block. Generated; do not edit. Removed in 2.0.0. */",
  dark.tkShared,
  dark.tkRoles,
  light.tkRoles,
  true,
)

/** @param {Token[]} tokens */
const asJson = (tokens) => Object.fromEntries(tokens.map((t) => [cssName(t), cssValue(t)]))
const json = `${JSON.stringify(
  {
    $schema: "https://www.designtokens.org/TR/2025.10/format/",
    name: "@tanksterai/tokens",
    selectors: { dark: DARK.split(",\n"), mediaLight: MEDIA_LIGHT, light: LIGHT.split(",\n") },
    shared: asJson(dark.shared),
    themes: { dark: asJson(dark.roles), light: asJson(light.roles) },
    tk: { shared: asJson(dark.tkShared), themes: { dark: asJson(dark.tkRoles), light: asJson(light.tkRoles) } },
    descriptions: Object.fromEntries(
      [...dark.shared, ...dark.roles].map((t) => [cssName(t), t.$description ?? t.original?.$description ?? ""]),
    ),
  },
  null,
  2,
)}\n`

const out = path.resolve(process.argv[2] ?? path.join(root, "dist"))
mkdirSync(out, { recursive: true })
const files = { "tokens.css": tokensCss, "tankster.css": tanksterCss, "tokens.json": json }
/** @param {string} s */
const sum = (s) => createHash("sha256").update(s).digest("hex")
for (const [name, text] of Object.entries(files)) writeFileSync(path.join(out, name), text)
writeFileSync(
  path.join(out, "SHA256SUMS"),
  Object.entries(files)
    .map(([name, text]) => `${sum(text)}  ${name}`)
    .join("\n") + "\n",
)
console.log(
  `built @tanksterai/tokens: ${dark.shared.length} shared tokens, ${dark.roles.length} roles and ${dark.tkRoles.length} --tk-* colour aliases per theme`,
)
