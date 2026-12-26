// Builds @tanksterai/css's dist/:
//
//   tankster.css    ONE pre-compiled stylesheet (Tailwind 4 CLI, minified): the tokens, the --tk-*
//                   migration aliases, glass, every class the components, stories and recipes use,
//                   theme switching, the reduced-motion and forced-colours rules, and
//                   --tankster-ui-version. Products need neither Tailwind nor React.
//   theme.css       The Tailwind theme entry, for apps that do use Tailwind (tokens inlined).
//   fonts.css       @font-face for Geist and Geist Mono (SIL OFL 1.1), font-display: swap, pointing at
//   fonts/          the self-hosted woff2 files and both licence texts.
//   recipes/        Static markup for every story, rendered with renderToString from the built
//                   @tanksterai/react, plus the <head> recipes, JSON-LD templates, a page shell and
//                   recipes.json (the index).
//   favicon.svg     The Tankster AI logo's lightning T, copied from the logo kit (FAVICON in
//                   scripts/brand-assets.mjs). The same colours in dark and light tabs.
//   brand/          The Tankster AI logo kit: brand/index.json lists every file and its use.
//                   brand/once/ holds each product's lockup moving once.
//   jsonld.mjs      jsonLd() and jsonLdScript(): JSON-LD escaped for a <script> element, for the
//                   public head recipe.
//   tankster.embedded.css  tankster.css with the Geist faces inside it as woff2 data URLs (embed-sheet.mjs).
//   tankster.css.ts    the embedded sheet as a TypeScript module with its body hash in the header (checked-sheet.mjs).
//   tankster.css.sha256  The hash of the embedded sheet in sha256sum format.
//   SHA256SUMS      A hash of every file above.
//
// AGENTS.md is written afterwards by scripts/agents.mjs at the repository root, from the API file.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"

import { placeholders, renderAllStories } from "../../../scripts/stories.mjs"
import { FAVICON, themeColors } from "./brand-assets.mjs"
import { renderCheckedSheet, renderHashFile, sha256Hex, SHEET_HASH_FILE, SHEET_MODULE, SHEET_SOURCE } from "./checked-sheet.mjs"
import { compactSpaces, EMBEDDED_SHEET_OUTPUT, embedSheetFromDist } from "./embed-sheet.mjs"
import { writeFonts } from "./fonts.mjs"

const root = path.resolve(import.meta.dirname, "..")
const dist = path.join(root, "dist")
const require = createRequire(import.meta.url)
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"))
const VERSION = pkg.version
const tokensDir = path.dirname(require.resolve("@tanksterai/tokens/package.json"))
const tokensCss = readFileSync(path.join(tokensDir, "dist/tokens.css"), "utf8")
const tokensJson = JSON.parse(readFileSync(path.join(tokensDir, "dist/tokens.json"), "utf8"))

/** @param {string} what */
const banner = (what) =>
  `/*! @tanksterai/css ${VERSION} | ${what} | Source-available, see LICENSE. Geist and Geist Mono: SIL OFL 1.1 (fonts/). Generated: do not edit. */\n`
const versionRule = `:root{--tankster-ui-version:"${VERSION}"}\n`

rmSync(dist, { recursive: true, force: true })
mkdirSync(path.join(dist, "fonts"), { recursive: true })
mkdirSync(path.join(dist, "recipes"), { recursive: true })

// 1. The compiled stylesheet.
const cli = path.join(path.dirname(require.resolve("@tailwindcss/cli/package.json")), "dist", "index.mjs")
const compiled = path.join(dist, ".compiled.css")
execFileSync(process.execPath, [cli, "-i", path.join(root, "src/tankster.css"), "-o", compiled, "--minify"], {
  cwd: root,
  stdio: ["ignore", "ignore", "inherit"],
})
// Tailwind's own licence banner (MIT) is kept: its notice must stay in every copy (NOTICE).
const css = compactSpaces(readFileSync(compiled, "utf8").trimEnd())
rmSync(compiled)
writeFileSync(path.join(dist, "tankster.css"), `${banner("Ember Glass, compiled with Tailwind CSS 4")}${css}\n${versionRule}`)

// 2. The Tailwind theme entry, with the tokens inlined so it needs no other package.
const themeSource = readFileSync(path.join(root, "src/theme.css"), "utf8")
const IMPORT = '@import "@tanksterai/tokens/tokens.css";'
if (!themeSource.includes(IMPORT)) throw new Error(`src/theme.css must contain ${IMPORT}`)
writeFileSync(
  path.join(dist, "theme.css"),
  `${banner("Ember Glass Tailwind theme: import after tailwindcss, add @tanksterai/react to @source")}${themeSource.replace(IMPORT, tokensCss.trim())}\n${versionRule}`,
)

// 2a. Page transitions, opt in (see src/transitions.css): a file of its own, never in theme.css.
writeFileSync(
  path.join(dist, "transitions.css"),
  `${banner("Ember Glass page transitions: import after theme.css or tankster.css, for multi-page sites only")}${readFileSync(path.join(root, "src/transitions.css"), "utf8")}`,
)

// 2b. The JSON-LD helper for the public head recipe (no dependencies; see src/jsonld.mjs).
for (const file of ["jsonld.mjs", "jsonld.d.mts", "ui-checks.mjs", "ui-checks.d.mts"]) copyFileSync(path.join(root, "src", file), path.join(dist, file))
// The spark: the player, its types, and the approved lightning's shapes it draws.
copyFileSync(path.join(root, "src", "spark", "player.mjs"), path.join(dist, "spark.mjs"))
copyFileSync(path.join(root, "src", "spark", "player.d.mts"), path.join(dist, "spark.d.mts"))
mkdirSync(path.join(dist, "spark"), { recursive: true })
copyFileSync(path.join(root, "src", "spark", "bolts.json"), path.join(dist, "spark", "bolts.json"))

// 3. Fonts: every normal-style subset Fontsource ships, so unicode-range picks what a page needs
// (scripts/fonts.mjs, which writes dist/fonts/ and fonts.css).
const { faces, preload } = writeFonts({
  packages: [
    ["@fontsource-variable/geist", "Geist"],
    ["@fontsource-variable/geist-mono", "GeistMono"],
  ].map(([name, label]) => ({ name, label, dir: path.dirname(require.resolve(`${name}/package.json`)) })),
  dist,
  banner: banner("Geist and Geist Mono, self-hosted: no request leaves your origin"),
})

// 4. Recipes: every story's server markup, and the page-level templates.
const stories = await renderAllStories()
/** @param {string} text */
const sha = (text) => createHash("sha256").update(text).digest("hex")
const index = []
for (const story of stories) {
  if (/\sstyle="/.test(story.html)) throw new Error(`${story.id}: a style attribute in the server markup`)
  const file = `${story.id}.html`
  writeFileSync(path.join(dist, "recipes", file), story.html)
  index.push({
    id: story.id,
    kind: story.kind,
    title: story.title,
    name: story.name,
    file,
    story: story.file,
    surface: story.surface,
    placeholders: placeholders(story.html),
    sha256: sha(story.html),
  })
}
// The browser toolbar's colour in each theme: the background role, as sRGB hex.
const toolbar = themeColors(tokensJson)
const templates = path.join(root, "src/recipes")
for (const [file, kind, name, description] of [
  ["head-private.html", "head", "Private page head", "Every page that is not meant to be found: sign-in, consent, approvals, app screens. noindex, nofollow and no structured data."],
  ["head-public.html", "head", "Public page head", "A page meant to be found: title, description, canonical URL, Open Graph and the JSON-LD templates."],
  ["jsonld-organization.json", "jsonld", "Organization JSON-LD", "schema.org Organization for Tankster AI Ltd, for public pages."],
  ["jsonld-software-application.json", "jsonld", "SoftwareApplication JSON-LD", "schema.org SoftwareApplication with offers, for a public product page."],
  ["document.html", "document", "Page shell", 'A whole page: lang="en-GB", one of the head recipes, the stylesheets and the ambient backdrop.'],
]) {
  const text = readFileSync(path.join(templates, file), "utf8")
    .replaceAll("{{tankster-ui-version}}", VERSION)
    .replaceAll("{{theme-color-dark}}", toolbar.dark)
    .replaceAll("{{theme-color-light}}", toolbar.light)
  writeFileSync(path.join(dist, "recipes", file), text)
  index.push({ id: file.replace(/\.\w+$/, ""), kind, title: "Templates", name, file, description, preload, sha256: sha(text) })
}
writeFileSync(
  path.join(dist, "recipes", "recipes.json"),
  `${JSON.stringify({ name: "@tanksterai/css", version: VERSION, recipes: index }, null, 2)}\n`,
)

// 4b. The favicon: the approved lightning T from the logo kit, as it is (scripts/brand-assets.mjs).
copyFileSync(path.join(root, "src/brand", FAVICON), path.join(dist, "favicon.svg"))

// 4c. The Tankster AI logo kit (src/brand): the company logo and each product's symbol and lockup, still, for light
//     pages and at small sizes, as SVG, the company logo moving once, plus the PNG icons. Copied as they are: generated outside this
//     repository from the approved logo rounds, and checked by test/brand.test.ts.
// The platform uploads (brand/platforms), the videos (brand/motion), the repeating files (brand/loop) and the products'
// moving symbols stay in the repository, out of the package. Adding one later breaks nobody; taking one out would.
const brandSrc = path.join(root, "src/brand")
const forPeople = new Set(["platforms", "motion", "once", "loop"])
cpSync(brandSrc, path.join(dist, "brand"), {
  recursive: true,
  filter: (src) => !forPeople.has(path.relative(brandSrc, src).split(path.sep)[0]),
})
// The products' lockups moving once (brand/once), for dark and light pages, at the same path as in the repository, each
// added to the package's index with the use brand/once/index.json gives it. Only a product the package already ships a
// still lockup for (svg/products) can get in, so a moving file can never publish a product the kit does not.
/** @type {Record<string, string>} */
const onceUses = JSON.parse(readFileSync(path.join(brandSrc, "once/index.json"), "utf8"))
const brandIndexFile = path.join(dist, "brand/index.json")
/** @type {Record<string, string>} */
const brandIndex = JSON.parse(readFileSync(brandIndexFile, "utf8"))
for (const product of readdirSync(path.join(brandSrc, "svg/products")).sort()) {
  for (const file of [`products/${product}/lockup.svg`, `products/${product}/light/lockup.svg`]) {
    if (!onceUses[file]) throw new Error(`brand/once/index.json does not list ${file}`)
    mkdirSync(path.dirname(path.join(dist, "brand/once", file)), { recursive: true })
    copyFileSync(path.join(brandSrc, "once", file), path.join(dist, "brand/once", file))
    brandIndex[`once/${file}`] = onceUses[file]
  }
}
writeFileSync(brandIndexFile, `${JSON.stringify(brandIndex, null, 1)}\n`)

// 4d. The embedded sheet: tankster.css with the typeface inside it (scripts/embed-sheet.mjs). A new file; the
// stylesheet and fonts.css above stay as they are for existing consumers.
writeFileSync(path.join(dist, EMBEDDED_SHEET_OUTPUT), embedSheetFromDist(dist))

// 4e. The checked sheet: the embedded sheet as a TypeScript module, and its hash in sha256sum format (scripts/checked-sheet.mjs).
const sheet = readFileSync(path.join(dist, SHEET_SOURCE), "utf8")
writeFileSync(path.join(dist, SHEET_MODULE), renderCheckedSheet({ body: sheet, version: VERSION }))
writeFileSync(path.join(dist, SHEET_HASH_FILE), renderHashFile(sha256Hex(sheet)))

// 5. Checksums of everything in dist/.
/**
 * @param {string} dir
 * @param {string} [base]
 * @returns {string[]}
 */
function files(dir, base = dir) {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const full = path.join(dir, name)
      /** @type {string[]} */
      const found = statSync(full).isDirectory() ? files(full, base) : [path.relative(base, full).split(path.sep).join("/")]
      return found
    })
}
const sums = files(dist)
  .filter((f) => f !== "SHA256SUMS")
  .map((f) => `${createHash("sha256").update(readFileSync(path.join(dist, f))).digest("hex")}  ${f}`)
writeFileSync(path.join(dist, "SHA256SUMS"), `${sums.join("\n")}\n`)

const size = statSync(path.join(dist, "tankster.css")).size
console.log(`built @tanksterai/css ${VERSION}: tankster.css ${size} bytes, ${faces.length} font faces, ${index.length} recipes`)
