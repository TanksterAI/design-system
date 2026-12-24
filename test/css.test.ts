// The built @tanksterai/css: one self-contained stylesheet that carries its version, switches themes
// on any element, keeps glass degradable and focus visible under forced colours, loads nothing from
// another origin, and ships what its package.json promises.
import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

const ROOT = path.resolve(import.meta.dirname, "..")
const DIST = path.join(ROOT, "packages/css/dist")
const read = (f: string) => readFileSync(path.join(DIST, f), "utf8")
const css = read("tankster.css")
const version = JSON.parse(readFileSync(path.join(ROOT, "packages/css/package.json"), "utf8")).version

describe("tankster.css", () => {
  test("takes classes only from its declared sources, never from the package's prose", () => {
    // Tailwind scans the stylesheet's own folder unless told not to, and makes utilities of words in
    // README, AGENTS.md and CHANGELOG.md (the 1.1.0 CHANGELOG added cursor-grab this way).
    const source = readFileSync(path.join(ROOT, "packages/css/src/tankster.css"), "utf8")
    expect(source).toMatch(/^@import "tailwindcss" source\(none\);$/m)
    const sources = [...source.matchAll(/^@source "([^"]+)";$/gm)].map((m) => m[1])
    expect(sources).toEqual(["../../react/src", "../../../stories", "./recipes"])
    for (const s of sources) expect(existsSync(path.join(ROOT, "packages/css/src", s)), s).toBe(true)
  })

  test("declares its version", () => {
    expect(css).toContain(`--tankster-ui-version:"${version}"`)
    expect(css.startsWith(`/*! @tanksterai/css ${version} `)).toBe(true)
  })

  test("switches theme with .dark / .light and [data-theme] on any element, the --tk-* aliases too", () => {
    for (const selector of [":root,.dark,[data-theme=dark]{", ".light,[data-theme=light]{", ":root:not(.dark):not([data-theme=dark]){"]) {
      expect(css.split(selector).length - 1, selector).toBe(2) // once for the roles, once for the --tk-* aliases
    }
    expect(css).toMatch(/--tk-accent:oklch\(/)
  })

  test("glass degrades to opaque", () => {
    expect(css).toMatch(/\.glass\{/)
    expect(css).toMatch(/@supports not \(\((-webkit-)?backdrop-filter:blur\(1px\)\) or \((-webkit-)?backdrop-filter:blur\(1px\)\)\)\{\.glass\{background-color:var\(--popover\)/)
    for (const query of ["prefers-reduced-transparency:reduce", "prefers-contrast:more", "forced-colors:active"]) {
      expect(css, query).toMatch(new RegExp(`@media \\(${query}\\)\\{\\.glass\\{`))
    }
  })

  test("every focusable part gets a system-colour outline under forced colours", () => {
    const forced = css.match(/@media \(forced-colors:active\)\{\[data-slot=button\][^]*?\}/)?.[0] ?? ""
    for (const slot of ["button", "input", "dialog-close", "dialog-trigger", "floor", "work-token", "budget-list", "scrubber-input", "segmented-input", "tabs-trigger", "tabs-content"]) expect(forced, slot).toContain(`[data-slot=${slot}]:focus-visible`)
    expect(css).toMatch(/\[data-slot=switch-input\]:focus-visible~\[data-slot=switch-track\]\{outline/)
  })

  test("the current nav link keeps an outward focus outline under forced colours", () => {
    // Only inside the forced-colours block: elsewhere the focus ring is a box shadow. The minifier
    // may reorder declarations and lowercase colours, so each rule is read whole.
    const start = css.indexOf("@media (forced-colors:active){[data-slot=button]")
    expect(start, "the forced-colours block").toBeGreaterThan(-1)
    // That block alone, to its matching brace: no rule after it may satisfy the checks.
    let depth = 0
    let end = start
    for (let i = css.indexOf("{", start); i < css.length; i++) {
      if (css[i] === "{") depth++
      else if (css[i] === "}" && --depth === 0) {
        end = i + 1
        break
      }
    }
    const forced = css.slice(start, end)
    const rule = (selector: string) => {
      const at = forced.indexOf(`${selector}{`)
      return at < 0 ? "" : forced.slice(at + selector.length + 1, forced.indexOf("}", at)).toLowerCase()
    }
    expect(rule("[data-slot=nav-link][aria-current=page]"), "the inset current-page outline").toMatch(/outline-offset:-2px/)
    const focused = rule("[data-slot=nav-link][aria-current=page]:focus-visible")
    expect(focused, "a focus outline for the current link").toMatch(/outline:2px solid highlight/)
    expect(focused).toMatch(/outline-offset:2px/)
    // And nowhere outside that block.
    const outside = css.slice(0, start) + css.slice(end)
    expect(outside).not.toContain("[data-slot=nav-link][aria-current=page]:focus-visible")
  })


  test("loads nothing from anywhere: no @import, no remote url()", () => {
    expect(css).not.toMatch(/@import/)
    for (const m of css.matchAll(/url\(([^)]*)\)/g)) expect(m[1], m[0]).not.toMatch(/^["']?(https?:)?\/\//)
  })

  test("has every class the recipes use", () => {
    const classes = new Set(JSON.parse(readFileSync(path.join(ROOT, "api/public-api.json"), "utf8")).classes)
    const recipes = readdirSync(path.join(DIST, "recipes")).filter((f) => f.endsWith(".html") && !f.startsWith("head-"))
    const missing = new Set<string>()
    for (const f of recipes) {
      for (const [, list] of read(`recipes/${f}`).matchAll(/class="([^"]*)"/g)) {
        for (const c of list
          .replace(/&amp;/g, "&")
          .replace(/&#x27;/g, "'")
          .replace(/&gt;/g, ">")
          .split(/\s+/)
          .filter(Boolean)) {
          // group/x and peer markers, lucide's own icon classes and the theme hook carry no styles.
          if (/^(group|peer)(\/|$)|^lucide|^theme-/.test(c)) continue
          if (!classes.has(c)) missing.add(`${c} (${f})`)
        }
      }
    }
    expect([...missing]).toEqual([])
  })
})

describe("fonts", () => {
  test("every face is self-hosted with font-display: swap", () => {
    const fonts = read("fonts.css")
    const faces = fonts.match(/@font-face\s*\{[^}]*\}/g) ?? []
    expect(faces.length).toBeGreaterThanOrEqual(4)
    for (const face of faces) {
      expect(face).toMatch(/font-display:\s*swap/)
      const file = /url\(\.\/fonts\/([^)]+)\)/.exec(face)?.[1]
      expect(file && existsSync(path.join(DIST, "fonts", file)), face).toBe(true)
    }
    expect(fonts).toMatch(/font-family:\s*"Geist Variable"/)
    expect(fonts).toMatch(/font-family:\s*"Geist Mono Variable"/)
  })

  test("both licence texts ship", () => {
    for (const f of ["LICENSE-Geist.txt", "LICENSE-GeistMono.txt"]) expect(read(`fonts/${f}`)).toMatch(/SIL Open Font License/)
    expect(readFileSync(path.join(ROOT, "packages/css/LICENSE"), "utf8")).toMatch(/^Tankster AI Source-Available Licence\n/)
  })
})

describe("theme.css, for apps on Tailwind", () => {
  test("has the tokens inlined and the version", () => {
    const theme = read("theme.css")
    expect(theme).not.toContain("@import")
    expect(theme).toMatch(/--background: oklch\(/)
    expect(theme).toContain("@theme inline")
    expect(theme).toContain("@utility glass")
    expect(theme).toContain(`--tankster-ui-version:"${version}"`)
  })
})

describe("jsonld helper (@tanksterai/css/jsonld)", async () => {
  const { jsonLd, jsonLdScript } = await import("../packages/css/dist/jsonld.mjs")
  const LINE_SEPARATORS = String.fromCharCode(0x2028, 0x2029)
  const hostile = { "@type": "Organization", description: `Fast </script><script>alert(1)</script> & "safe"${LINE_SEPARATORS}` }

  test("escapes what would end or break a <script> element, and round-trips", () => {
    const text = jsonLd(hostile)
    expect(text).not.toMatch(new RegExp(`[<>&${LINE_SEPARATORS}]`))
    expect(JSON.parse(text)).toEqual(hostile)
  })

  test("writes the whole element with the nonce", () => {
    const tag = jsonLdScript(hostile, 'abc"<')
    expect(tag.startsWith('<script type="application/ld+json" nonce="abc&#34;&#60;">')).toBe(true)
    expect(tag.match(/<\/script>/g)).toHaveLength(1)
    expect(jsonLdScript({ a: 1 })).toBe('<script type="application/ld+json">{"a":1}</script>')
  })

  test("the public head recipe tells whoever fills it to use the helper", () => {
    expect(read("recipes/head-public.html")).toContain("jsonLd() from @tanksterai/css/jsonld")
  })
})

describe("ui-checks (@tanksterai/css/ui-checks)", async () => {
  const checks = await import("../packages/css/dist/ui-checks.mjs")
  const pkg = JSON.parse(readFileSync(new URL("../packages/css/package.json", import.meta.url), "utf8"))

  test("is exported with its types, and ships with the package", () => {
    expect(pkg.exports["./ui-checks"]).toEqual({ types: "./dist/ui-checks.d.mts", default: "./dist/ui-checks.mjs" })
    expect(existsSync(new URL("../packages/css/dist/ui-checks.d.mts", import.meta.url))).toBe(true)
    expect(Object.keys(checks).sort()).toEqual(["AXE_TAGS", "HOVER_EXEMPT", "UI_CHECK_WIDTHS", "checkAccessibility", "checkFocusIndicators", "checkInteractionStates", "checkLayout", "defineUiChecks", "finishAnimations", "guardInteractions", "layoutProblems"])
  })

  test("imports nothing at load time, so it runs where Playwright sends it", () => {
    const source = read("ui-checks.mjs")
    expect(source).not.toMatch(/^import /m)
    // Playwright serialises the function with toString(): it must not close over module scope.
    expect(new Function(`return (${checks.layoutProblems.toString()})`)()).toBeTypeOf("function")
  })

  test("checks 320 px, a phone and a desktop, against WCAG 2.2 AA", () => {
    expect(checks.UI_CHECK_WIDTHS).toEqual([320, 412, 1280])
    expect(checks.AXE_TAGS).toContain("wcag22aa")
  })

  test("checkLayout waits for fonts, measures in a viewport as tall as the page, and puts it back", async () => {
    const calls: unknown[] = []
    const sizes: unknown[] = []
    const answers = [undefined, 2600, ["a problem"]]
    const page = {
      evaluate: async (fn: unknown, arg?: unknown) => (calls.push([fn, arg]), answers[calls.length - 1]),
      viewportSize: () => ({ width: 412, height: 900 }),
      setViewportSize: async (size: unknown) => void sizes.push(size),
    }
    expect(await checks.checkLayout(page as never, { minGap: 12 })).toEqual(["a problem"])
    expect(calls).toHaveLength(3)
    expect((calls[2] as unknown[])[0]).toBe(checks.layoutProblems)
    expect((calls[2] as unknown[])[1]).toEqual({ minGap: 12 })
    expect(sizes).toEqual([{ width: 412, height: 2600 }, { width: 412, height: 900 }])
    // A page shorter than the viewport is measured as it is.
    answers[1] = 600
    calls.length = 0
    sizes.length = 0
    await checks.checkLayout(page as never)
    expect(sizes).toEqual([])
  })

  test("checkAccessibility says what to install when axe is missing", async () => {
    await expect(checks.checkAccessibility({} as never)).rejects.toThrow(/needs @axe-core\/playwright/)
  })

  test("defineUiChecks writes a layout and an axe test per route per width, and focus and state tests only when asked", () => {
    const names: string[] = []
    const uses: unknown[] = []
    const t = Object.assign((name: string) => names.push(name), { describe: (name: string, body: () => void) => (names.push(name), body()), use: (o: unknown) => uses.push(o) })
    checks.defineUiChecks(t as never, (() => ({})) as never, { routes: ["/", "/rules"], widths: [320, 1280] })
    expect(names).toEqual(["at 320 px", "/ keeps its layout", "/ has no WCAG 2.2 AA violations", "/rules keeps its layout", "/rules has no WCAG 2.2 AA violations", "at 1280 px", "/ keeps its layout", "/ has no WCAG 2.2 AA violations", "/rules keeps its layout", "/rules has no WCAG 2.2 AA violations"])
    expect(uses).toEqual([{ viewport: { width: 320, height: 900 } }, { viewport: { width: 1280, height: 900 } }])
    names.length = 0
    for (const focus of [true, { maxStops: 5 }]) {
      checks.defineUiChecks(t as never, (() => ({})) as never, { routes: ["/"], widths: [320], focus })
      expect(names, JSON.stringify(focus)).toEqual(["at 320 px", "/ keeps its layout", "/ shows a focus indicator at every Tab stop", "/ has no WCAG 2.2 AA violations"])
      names.length = 0
    }
    for (const states of [true, { maxControls: 5 }]) {
      checks.defineUiChecks(t as never, (() => ({})) as never, { routes: ["/"], widths: [320], states })
      expect(names, JSON.stringify(states)).toEqual(["at 320 px", "/ keeps its layout", "/ changes on hover and press and handles disabled controls", "/ has no WCAG 2.2 AA violations"])
      names.length = 0
    }
    checks.defineUiChecks(t as never, (() => ({})) as never, { routes: ["/"], widths: [320], axe: false, states: false })
    expect(names).toEqual(["at 320 px", "/ keeps its layout"])
    names.length = 0
    checks.defineUiChecks(t as never, (() => ({})) as never, { routes: ["/"], widths: [320], axe: false })
    expect(names).toEqual(["at 320 px", "/ keeps its layout"])
    names.length = 0
    checks.defineUiChecks(t as never, (() => ({})) as never, { routes: ["/"], widths: [320], axe: false, focus: false })
    expect(names).toEqual(["at 320 px", "/ keeps its layout"])
    expect(() => checks.defineUiChecks(t as never, (() => ({})) as never, { routes: [] })).toThrow(/at least one route/)
  })
})

describe("packaging", () => {
  test("@tanksterai/react's declarations import .js files, never the .ts/.tsx sources", () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => (statSync(path.join(dir, n)).isDirectory() ? walk(path.join(dir, n)) : n.endsWith(".d.ts") ? [path.join(dir, n)] : []))
    const files = walk(path.join(ROOT, "packages/react/dist"))
    expect(files.length).toBeGreaterThan(10)
    for (const file of files) {
      const text = readFileSync(file, "utf8")
      expect(text, file).not.toMatch(/(?:from|import)\s*\(?\s*["']\.{1,2}\/[^"']+\.tsx?["']/)
    }
  })

  test("SHA256SUMS covers every file in dist/", () => {
    const sums = read("SHA256SUMS").trim().split("\n")
    const listed = sums.map((l) => l.split(/\s+/)[1])
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => (statSync(path.join(dir, n)).isDirectory() ? walk(path.join(dir, n)) : [path.relative(DIST, path.join(dir, n))]))
    expect(listed.sort()).toEqual(walk(DIST).filter((f) => f !== "SHA256SUMS").sort())
    for (const line of sums) {
      const [hash, file] = line.split(/\s+/)
      expect(createHash("sha256").update(readFileSync(path.join(DIST, file))).digest("hex"), file).toBe(hash)
    }
  })

  test.each(["tokens", "css", "react"])("@tanksterai/%s publishes to GitHub Packages, linked to this repository, and its exports exist", (name) => {
    const dir = path.join(ROOT, "packages", name)
    const pkg = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"))
    expect(pkg.name).toBe(`@tanksterai/${name}`)
    expect(pkg.publishConfig).toEqual({ registry: "https://npm.pkg.github.com" })
    expect(pkg.repository).toMatchObject({ url: "git+https://github.com/TanksterAI/design-system.git", directory: `packages/${name}` })
    expect(pkg.license).toBe("SEE LICENSE IN LICENSE")
    expect(pkg.private).toBeUndefined()
    expect(pkg.scripts?.preinstall ?? pkg.scripts?.install ?? pkg.scripts?.postinstall).toBeUndefined()
    const targets = (value: unknown): string[] =>
      typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(targets) : []
    for (const target of targets(pkg.exports)) {
      const file = path.join(dir, target.replace("*", ""))
      expect(existsSync(file), `${name}: ${target}`).toBe(true)
    }
  })

  test("@tanksterai/css and @tanksterai/tokens have no runtime dependencies", () => {
    for (const name of ["css", "tokens"]) {
      const pkg = JSON.parse(readFileSync(path.join(ROOT, "packages", name, "package.json"), "utf8"))
      expect(pkg.dependencies, name).toBeUndefined()
    }
  })

  test("@tanksterai/react has React as a peer and only its five small dependencies plus @tanksterai/css", () => {
    const pkg = JSON.parse(readFileSync(path.join(ROOT, "packages/react/package.json"), "utf8"))
    expect(Object.keys(pkg.peerDependencies).sort()).toEqual(["react", "react-dom"])
    expect(Object.keys(pkg.dependencies).sort()).toEqual(
      ["@base-ui/react", "@tanksterai/css", "class-variance-authority", "clsx", "lucide-react", "tailwind-merge"].sort(),
    )
    const EXACT = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/
    for (const [dep, range] of Object.entries(pkg.dependencies)) expect(range, `${dep} is pinned exactly`).toMatch(EXACT)
    // A pre-release (changeset pre mode) pins its own @tanksterai/css as X.Y.Z-next.N; a range is still refused.
    expect("1.2.3-next.0").toMatch(EXACT)
    for (const range of ["^1.2.3", "~1.2.3", "1.2.x", "1.2.3 - 2.0.0", "1.2.3 || 2.0.0"]) expect(range).not.toMatch(EXACT)
  })
})
