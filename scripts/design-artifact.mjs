// Writes the files of the Ember Glass design system on claude.ai (an artifact made from claude.ai's
// "Design System" type), generated from the built packages, so the page always shows exactly what a
// release ships: the tokens, the brand book (whose rules come from the agent guide), one card per
// component family with a live preview of its stories, the component bundle, the stylesheet, the
// fonts and the mark. The same commit always gives the same files.
//
// The page is code-owned: nobody edits it in the browser. A sync (by hand, or the daily scheduled
// task) checks out a release, runs `npm ci && npm run build && npm run design-artifact`, and
// publishes build/design-artifact/project/ over the page; see `npm run design-artifact -- --help`.
//
// Usage: node scripts/design-artifact.mjs [--out <dir>] [--ref <name>]
//   --out  where to write (default build/design-artifact); the page's files go under <out>/project/
//   --ref  the name recorded with the commit (default: the @tanksterai/css tag at HEAD, else HEAD)
//
// Reads, and so needs `npm run build` first: packages/tokens/dist, packages/css/dist,
// packages/react/dist, api/public-api.json and the agent guide (packages/css/AGENTS.md).
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import { parseArgs } from "node:util"

import ts from "typescript-api"

import { markFile, markSvg } from "../packages/css/scripts/brand-assets.mjs"

const ROOT = path.resolve(import.meta.dirname, "..")
const read = (/** @type {string} */ p) => readFileSync(path.join(ROOT, p), "utf8")
const readJson = (/** @type {string} */ p) => JSON.parse(read(p))

export const TITLE = "Ember Glass"
export const NAMESPACE = "EmberGlass"
export const REPO = "TanksterAI/design-system"
const REACT_SRC = "packages/react/src/components"

// ---------------------------------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------------------------------

/** @param {{ components: number[], alpha?: number }} v */
const oklch = (v) => `oklch(${v.components.join(" ")}${v.alpha === undefined ? "" : ` / ${v.alpha}`})`

/** The theme order of the page: the products' default (dark, on :root) first. */
const THEMES = [
  { id: "dark", name: "Dark" },
  { id: "light", name: "Light" },
]

/**
 * What each text role is guaranteed to read on, from test/contrast.test.ts (which fails the build if
 * any of them drops below its minimum, in both themes, composited over glass on the brightest glow).
 */
const TEXT_ON_SURFACES =
  "4.5:1 or more on background, glass, glass-inset, popover, surface-raised and the dialog, in both themes (test/contrast.test.ts)."
const PAIRS = {
  "primary-foreground": "Text on primary and primary-hover: 4.5:1 in both themes (test/contrast.test.ts).",
  "secondary-foreground": "Text on secondary: 4.5:1 in both themes (test/contrast.test.ts).",
  "accent-foreground": "Text on accent: 4.5:1 in both themes (test/contrast.test.ts).",
  "destructive-foreground": "Text on a solid destructive or destructive-hover fill: 4.5:1 in both themes (test/contrast.test.ts).",
}
const TEXT_ROLES = ["foreground", "muted-foreground", "brand-text", "signal", "success", "warning", "destructive"]
const UI_ROLES = ["input", "primary", "ring", "signal", "success", "warning", "destructive", "muted-foreground"]

/** The Tailwind utility a role is used through, for its usage note. */
function utilityNote(/** @type {string} */ role, /** @type {Set<string>} */ classes) {
  const used = ["bg", "text", "border", "fill", "ring", "outline"].map((p) => `${p}-${role}`).filter((c) => classes.has(c))
  return used.length ? ` Used as ${used.map((c) => `\`${c}\``).join(", ")}.` : ` Read as \`var(--${role})\`.`
}

/**
 * The page's tokens.json, in the shape the Design System type reads (lists, not DTCG maps).
 * @param {{ ref: string, sha: string, date: string }} source
 * @param {Family[]} [shown] the families this build shows (releasedFamilies)
 */
export function tokensJson(source, shown = releasedFamilies()) {
  const primitives = readJson("packages/tokens/tokens/color.tokens.json").color
  const themes = {
    dark: readJson("packages/tokens/tokens/themes/dark.tokens.json").role,
    light: readJson("packages/tokens/tokens/themes/light.tokens.json").role,
  }
  const built = readJson("packages/tokens/dist/tokens.json")
  const api = readJson("api/public-api.json")
  const classes = new Set(api.classes)
  const shared = built.shared

  /** @type {{ name: string, value: unknown, usage: string }[]} */
  const color = []
  for (const [name, def] of Object.entries(primitives)) {
    if (name.startsWith("$")) continue
    color.push({ name, value: oklch(def.$value), usage: `${def.$description}. A primitive: products never use it directly; the theme roles alias it.` })
  }
  const primitiveValue = new Map(color.map((t) => [t.name, t.value]))
  for (const [role, def] of Object.entries(themes.dark)) {
    if (role.startsWith("$")) continue
    /** @type {Record<string, string>} */
    const value = {}
    for (const { id } of THEMES) {
      const alias = /** @type {{ $value: string }} */ (themes[/** @type {"dark" | "light"} */ (id)][role]).$value
      const target = /^\{color\.([^}]+)\}$/.exec(alias)?.[1]
      if (!target || !primitiveValue.has(target)) throw new Error(`role ${role} (${id}) aliases ${alias}, not a primitive`)
      // The alias must resolve to exactly what the built stylesheet declares.
      if (primitiveValue.get(target) !== built.themes[id][`--${role}`]) {
        throw new Error(`role ${role} (${id}): ${primitiveValue.get(target)} differs from the built ${built.themes[id][`--${role}`]}`)
      }
      value[id] = `{${target}}`
    }
    let usage = `${def.$description}.`
    if (TEXT_ROLES.includes(role)) usage += ` Text and icons: ${TEXT_ON_SURFACES}`
    if (role in PAIRS) usage += ` ${PAIRS[/** @type {keyof typeof PAIRS} */ (role)]}`
    if (UI_ROLES.includes(role) && !TEXT_ROLES.includes(role)) usage += " As a control edge, focus ring or meter fill: 3:1 or more on every surface, in both themes (test/contrast.test.ts)."
    if (role.startsWith("glow-")) usage += " Decoration only: never put text or controls on it."
    color.push({ name: role, value, usage: usage + utilityNote(role, classes) })
  }

  const px = (/** @type {string} */ name) => {
    const v = shared[`--${name}`]
    if (v === undefined) throw new Error(`--${name} is not in the built tokens`)
    return v
  }
  const spacing = [1, 2, 3, 4, 5, 6, 7].map((n) => ({
    name: `space-${n}`,
    value: px(`space-${n}`),
    usage: `Spacing step ${n}, as \`var(--space-${n})\` in plain CSS. Components use Tailwind's own spacing (p-4, gap-3: 0.25rem steps); this scale is for products' plain CSS.`,
  }))

  // Tailwind's rounded-* scale, derived from --radius in theme.css (calc(var(--radius) * f)).
  const theme = read("packages/css/src/theme.css")
  const base = Number.parseFloat(px("radius"))
  const derived = [...theme.matchAll(/--radius-(\w+):\s*calc\(var\(--radius\) \* ([\d.]+)\);/g)].map(([, step, f]) => ({
    name: `radius-${step}`,
    value: `${Number((base * Number(f)).toFixed(4))}rem`,
    usage: `\`rounded-${step}\`: --radius × ${f}.`,
  }))
  if (derived.length < 6) throw new Error("theme.css: the rounded-* scale was not found")
  if (!theme.includes("--radius-lg: var(--radius);")) throw new Error("theme.css: rounded-lg is no longer --radius")
  const radiusUses = {
    "radius-md": "Buttons xs and sm.",
    "radius-xl": "Alerts, fact lists, setting groups, the code display, small cards.",
    "radius-2xl": "Cards and glass panels.",
  }
  const radius = [
    { name: "radius", value: px("radius"), usage: "The Ember Glass corner radius, and `rounded-lg`: inputs and default buttons. The rounded-* scale derives from it." },
    ...derived
      .map((t) => ({ ...t, usage: `${t.usage}${t.name in radiusUses ? ` ${radiusUses[/** @type {keyof typeof radiusUses} */ (t.name)]}` : ""}` }))
      .sort((a, b) => Number.parseFloat(a.value) - Number.parseFloat(b.value)),
    ...["sm", "md", "lg", "xl", "pill"].map((s) => ({
      name: `radius-fixed-${s}`,
      value: px(`radius-fixed-${s}`),
      usage: `A fixed radius (carried over from design-tokens), \`var(--radius-fixed-${s})\`, for plain-CSS surfaces that must not follow --radius.`,
    })),
  ]

  // The glass utility's shadow, with each theme's own colours in place of its var()s.
  const glassUtility = /@utility glass \{([\s\S]*?)\n\}/.exec(theme)?.[1] ?? ""
  const shadowTemplate = /\n  box-shadow: ([^;]+);/.exec(glassUtility)?.[1]
  if (!shadowTemplate) throw new Error("theme.css: the glass utility's box-shadow was not found")
  /** @type {Record<string, string>} */
  const glassShadow = {}
  for (const { id } of THEMES) {
    glassShadow[id] = shadowTemplate.replace(/var\(--([\w-]+)\)/g, (_, v) => {
      const value = built.themes[id][`--${v}`]
      if (!value) throw new Error(`glass shadow: --${v} is not a ${id} role`)
      return value
    })
  }

  const fontFamilies = { sans: px("font-family-sans"), mono: px("font-family-mono") }

  return {
    name: TITLE,
    version: 1,
    meta: {
      source: "github",
      repo: REPO,
      ref: `${source.ref}@${source.sha}`,
      package: "packages/tokens, packages/css, packages/react",
      paths: {
        tokens: ["packages/tokens/tokens/color.tokens.json", "packages/tokens/tokens/themes/dark.tokens.json", "packages/tokens/tokens/themes/light.tokens.json", "packages/tokens/tokens/dimension.tokens.json", "packages/tokens/tokens/motion.tokens.json", "packages/tokens/tokens/typography.tokens.json", "packages/css/src/theme.css"],
        fonts: ["packages/css/dist/fonts"],
        assets: ["packages/react/src/components/tankster/mark.tsx"],
        docs: ["packages/css/AGENTS.md", "CLAUDE.md"],
      },
      components: Object.fromEntries(shown.map((f) => [f.name, `${REACT_SRC}/${f.src}`])),
      synced: source.date,
      generator: "scripts/design-artifact.mjs",
    },
    color: { themes: THEMES, tokens: color },
    type: typeTokens(fontFamilies),
    spacing: { tokens: spacing },
    radius: { tokens: radius },
    shadow: {
      tokens: [{ name: "shadow-glass", value: glassShadow, usage: "The `glass` utility's highlight and drop shadow. Use the `glass` class, never this shadow on its own." }],
    },
    glass: {
      note: "The backdrop behind every glass panel (the `glass` utility).",
      tokens: [
        { name: "glass-blur", value: px("glass-blur"), usage: "Backdrop blur behind glass." },
        { name: "glass-blur-modal", value: px("glass-blur-modal"), usage: "Backdrop blur behind a dialog or sheet (the `glass-modal` utility)." },
        { name: "glass-saturate", value: px("glass-saturate"), usage: "Backdrop saturation behind glass." },
      ],
    },
    duration: {
      note: "Every animation and transition stops under prefers-reduced-motion (theme.css).",
      tokens: [
        { name: "duration-fast", value: px("duration-fast"), usage: "Hover and press feedback." },
        { name: "duration-base", value: px("duration-base"), usage: "Most state changes." },
        { name: "duration-slow", value: px("duration-slow"), usage: "Entrances." },
      ],
    },
    easing: {
      note: "The springy `easing-spring` is a CSS linear() curve too long for this page: it is in the brand book.",
      tokens: [
        { name: "easing-out", value: px("easing-out"), usage: "Entrances and most state changes (`ease-out`)." },
        { name: "easing-standard", value: px("easing-standard"), usage: "Movement from one place to another (`ease-standard`)." },
      ],
    },
  }
}

/**
 * The type styles the components really use, read from the compiled stylesheet's scale. Each style
 * names the component and the classes it comes from; the build fails if a component stops using them.
 * @param {{ sans: string, mono: string }} families
 */
function typeTokens(families) {
  const css = read("packages/css/dist/tankster.css")
  /** @param {string} name */
  const themeVar = (name) => {
    const m = new RegExp(`${name.replace(/[-]/g, "\\-")}:([^;}]+)[;}]`).exec(css)
    if (!m) throw new Error(`tankster.css: ${name} not found`)
    return m[1].trim()
  }
  /** @param {string} expr calc(a / b) or a number */
  const num = (expr) => {
    const m = /^calc\(([\d.]+) \/ ([\d.]+)\)$/.exec(expr)
    return Number((m ? Number(m[1]) / Number(m[2]) : Number(expr)).toFixed(4))
  }
  const rem = (/** @type {string} */ v) => `${Number.parseFloat(v)}rem`
  const size = (/** @type {string} */ step) => ({ fontSize: rem(themeVar(`--text-${step}`)), lineHeight: num(themeVar(`--text-${step}--line-height`)) })
  const leading = (/** @type {string} */ l) => {
    if (l !== "none") return num(themeVar(`--leading-${l}`))
    // leading-none is a static utility, not a theme variable.
    if (!/\.leading-none\{[^}]*line-height:1[;}]/.test(css)) throw new Error("tankster.css: leading-none is no longer line-height 1")
    return 1
  }
  const weight = (/** @type {string} */ w) => Number(themeVar(`--font-weight-${w}`))
  const tight = themeVar("--tracking-tight").replace(/^-\./, "-0.")

  /**
   * @param {string} name
   * @param {string} file under packages/react/src/components
   * @param {string[]} classes that must appear together in one class string of the file
   * @param {Record<string, unknown>} style
   * @param {string} usage
   */
  const from = (name, file, classes, style, usage) => {
    const source = read(`${REACT_SRC}/${file}`)
    // The strings the code has, not those a comment quotes.
    /** @type {string[]} */
    const strings = []
    const collect = (/** @type {import("typescript-api").Node} */ node) => {
      if (ts.isStringLiteralLike(node)) strings.push(` ${node.text} `)
      ts.forEachChild(node, collect)
    }
    collect(parse(source))
    if (!strings.some((s) => classes.every((c) => s.includes(` ${c} `)))) {
      throw new Error(`type style ${name}: ${file} no longer has one class string with ${classes.join(" ")}`)
    }
    return { name, ...style, usage: `${usage} (${classes.join(" ")}, ${file}).` }
  }
  const MONO_LABEL = 0.6875

  return {
    fonts: [
      { family: "Geist Variable", file: "fonts/geist-latin-wght-normal.woff2", weight: "100 900", style: "normal" },
      { family: "Geist Mono Variable", file: "fonts/geist-mono-latin-wght-normal.woff2", weight: "100 900", style: "normal" },
    ],
    families,
    groups: [
      {
        name: "Headings",
        family: "sans",
        note: "Geist, self-hosted (SIL OFL 1.1). Headings are semibold and tight; the outcome title is the largest text a screen shows.",
        styles: [
          from("outcome-title", "tankster/outcome.tsx", ["text-2xl", "font-semibold", "tracking-tight"], { fontSize: size("2xl").fontSize, lineHeight: size("2xl").lineHeight, fontWeight: weight("semibold"), letterSpacing: tight, sample: "Approved" }, "The outcome of a flow, often the page's main heading"),
          from("card-title", "ui/card.tsx", ["text-lg", "leading-snug", "font-semibold", "tracking-tight"], { fontSize: size("lg").fontSize, lineHeight: leading("snug"), fontWeight: weight("semibold"), letterSpacing: tight, sample: "Example Relay" }, "A card's title"),
          from("status-title", "tankster/status-indicator.tsx", ["text-lg", "leading-tight", "font-semibold"], { fontSize: size("lg").fontSize, lineHeight: leading("tight"), fontWeight: weight("semibold"), sample: "Connected" }, "A status headline beside its dot"),
        ],
      },
      {
        name: "Text",
        family: "sans",
        note: "Body copy is 14px (text-sm); details are 12px in muted-foreground.",
        styles: [
          from("body", "ui/card.tsx", ["text-sm", "text-card-foreground"], { ...size("sm"), fontWeight: 400, sample: "Your browser is paired and online." }, "Body text in cards and dialogs"),
          from("button", "ui/button.tsx", ["text-sm", "font-semibold"], { ...size("sm"), fontWeight: weight("semibold"), sample: "Sync now" }, "Button labels"),
          from("label", "ui/label.tsx", ["text-sm", "leading-none", "font-medium"], { fontSize: size("sm").fontSize, lineHeight: leading("none"), fontWeight: weight("medium"), sample: "Device name" }, "Form labels"),
          from("badge", "ui/badge.tsx", ["text-xs", "font-medium"], { ...size("xs"), fontWeight: weight("medium"), sample: "Live" }, "Badges"),
          from("detail", "tankster/fact-list.tsx", ["text-xs", "text-muted-foreground"], { ...size("xs"), fontWeight: 400, sample: "Only you can approve this request." }, "The quieter line under a fact, a setting or a status"),
        ],
      },
      {
        name: "Mono",
        family: "mono",
        note: "Geist Mono, self-hosted (SIL OFL 1.1), for codes, keys and step numbers.",
        styles: [
          from("code", "tankster/code-display.tsx", ["font-mono", "text-3xl", "font-medium", "tracking-[0.18em]", "tabular-nums"], { ...size("3xl"), fontWeight: weight("medium"), letterSpacing: "0.18em", sample: "K7QF 2M9X" }, "A one-time code to type elsewhere"),
          from("code-label", "tankster/code-display.tsx", ["font-mono", `text-[${MONO_LABEL}rem]`, "tracking-[0.14em]", "uppercase"], { fontSize: `${MONO_LABEL}rem`, lineHeight: 1.5, fontWeight: 400, letterSpacing: "0.14em", sample: "PAIRING CODE" }, "The uppercase label over a code; line height is the inherited 1.5"),
          from("kbd", "ui/kbd.tsx", ["font-mono", "text-xs", "font-medium"], { ...size("xs"), fontWeight: weight("medium"), sample: "⌘ K" }, "Keyboard keys"),
        ],
      },
    ],
  }
}

// ---------------------------------------------------------------------------------------------------
// Component families: one card each
// ---------------------------------------------------------------------------------------------------

/**
 * @typedef {{
 *   name: string, src: string, parts: string[], group: string, height: number,
 *   stories: { file: string, name: string }[], summary: string, rules?: string[], custom?: string
 * }} Family
 * @typedef {{ families: string[], parts: string[], stories: string[], rules: string[] }} Omitted what the build lacks, or cannot use
 */

/** @type {Family[]} */
export const FAMILIES = [
  {
    name: "Alert", src: "ui/alert.tsx", parts: ["Alert", "AlertTitle", "AlertDescription"], group: "Components", height: 420,
    stories: [{ file: "ui/alert.stories.tsx", name: "Variants" }],
    summary: "A message inside a panel: information, a success, a warning, an error or the live signal.",
    rules: [
      "It is `role=\"alert\"` by default and interrupts a screen reader; pass `role={undefined}` (or `\"status\"`) for a static message.",
      "`success` is an outcome the person wanted (approved, saved); `signal` is the live mint (paired, online); `destructive` is an error.",
      "Give it an icon from lucide-react as its first child and a title that says the state in words.",
    ],
  },
  {
    name: "Badge", src: "ui/badge.tsx", parts: ["Badge", "badgeVariants"], group: "Components", height: 200,
    stories: [{ file: "ui/badge.stories.tsx", name: "Default" }, { file: "ui/badge.stories.tsx", name: "Tones" }, { file: "ui/badge.stories.tsx", name: "Orbit" }],
    summary: "One or two words of status or category beside a name.",
    rules: [
      "`signal`, `warning` and `destructive` are tinted tones; `orbit` adds a highlight travelling round the edge while something is in progress (it stops under reduced motion).",
      "A badge's words carry its meaning: never a coloured dot alone.",
    ],
  },
  {
    name: "Button", src: "ui/button.tsx", parts: ["Button", "buttonVariants"], group: "Components", height: 300,
    stories: [{ file: "ui/button.stories.tsx", name: "Variants" }, { file: "ui/button.stories.tsx", name: "Sizes" }, { file: "ui/button.stories.tsx", name: "WithIcon" }, { file: "ui/button.stories.tsx", name: "Disabled" }],
    summary: "The action: ember `default` for the one thing a screen is for, quieter variants for the rest.",
    rules: [
      "One `default` (ember) button per view. `secondary`, `outline` and `ghost` for the rest; `link` reads as a link.",
      "`destructive` is the tinted danger action; `destructive-solid` is only for the final confirm of a destructive action, in a dialog.",
      "Labels are verbs in sentence case: “Allow”, “Deny”, “Unpair”, “Sync now”.",
      "An icon-only button (`size=\"icon\"`) needs an `aria-label`. Icons take `data-icon=\"inline-end\"` after the label.",
    ],
  },
  {
    name: "Card", src: "ui/card.tsx", parts: ["Card", "CardHeader", "CardTitle", "CardDescription", "CardAction", "CardContent", "CardFooter"], group: "Components", height: 420,
    stories: [{ file: "ui/card.stories.tsx", name: "Glass" }, { file: "ui/card.stories.tsx", name: "Small" }],
    summary: "A glass panel holding one subject: a title, a description, content and an optional footer.",
    rules: ["A card is its own glass surface: put it on the ambient backdrop or the background, never inside another glass panel.", "`size=\"sm\"` tightens the spacing and radius for a 360 px popup."],
  },
  {
    name: "Dialog", src: "ui/dialog.tsx", parts: ["Dialog", "DialogTrigger", "DialogContent", "DialogHeader", "DialogFooter", "DialogTitle", "DialogDescription", "DialogClose"], group: "Components", height: 460,
    stories: [{ file: "ui/dialog.stories.tsx", name: "Confirm" }],
    summary: "A modal on the native <dialog>, opened and closed without JavaScript; press the trigger to open it.",
    rules: [
      "Every `Dialog` needs an `id` unique on the page: its trigger opens it by that id (`commandfor`).",
      "A confirm dialog starts on the safe choice: a `DialogClose` with `autoFocus`. The action is a real submit, `<Button type=\"submit\" name=\"intent\" value=\"…\">`, in a `<form method=\"post\">` inside `DialogContent`. Never make the destructive button a `DialogClose`.",
    ],
  },
  {
    name: "Field", src: "ui/field.tsx", parts: ["Field", "FieldLabel", "FieldDescription", "FieldError"], group: "Components", height: 420,
    stories: [{ file: "ui/form.stories.tsx", name: "FieldStates" }],
    summary: "A labelled control with its description and its error, wired for assistive technology.",
    rules: ["Mark the `Field` `invalid`, give the control `aria-invalid=\"true\"` and `aria-describedby` with the `FieldError`'s id (and the `FieldDescription`'s). The error says what went wrong in words."],
  },
  {
    name: "Input", src: "ui/input.tsx", parts: ["Input"], group: "Components", height: 300,
    stories: [{ file: "ui/form.stories.tsx", name: "InputWithLabel" }],
    summary: "A single-line text control: an opaque well with a 3:1 edge.",
    rules: ["Name it with a `Label` (or a `FieldLabel` inside a `Field`). Under an error it takes `aria-invalid=\"true\"`, and its edge turns destructive."],
  },
  {
    name: "Kbd", src: "ui/kbd.tsx", parts: ["Kbd"], group: "Components", height: 260,
    stories: [{ file: "ui/form.stories.tsx", name: "Primitives" }],
    summary: "A keyboard key or shortcut, set in Geist Mono.",
  },
  {
    name: "Label", src: "ui/label.tsx", parts: ["Label"], group: "Components", height: 300,
    stories: [{ file: "ui/form.stories.tsx", name: "InputWithLabel" }],
    summary: "The name of a form control.",
    rules: ["Point it at its control with `htmlFor`, or wrap the control. Inside a `Field`, use `FieldLabel`."],
  },
  {
    name: "Meter", src: "ui/meter.tsx", parts: ["Meter"], group: "Components", height: 260,
    stories: [{ file: "ui/meter.stories.tsx", name: "Default" }, { file: "ui/meter.stories.tsx", name: "Tones" }],
    summary: "A value in a known range (time left on a code, storage used), on the native <meter>.",
    rules: ["Name every meter: `aria-label=\"Time left on the code\"`, or a `<label for>` pointing at it.", "Update it by setting its `value` attribute: it needs no style attribute and no JavaScript."],
  },
  {
    name: "Separator", src: "ui/separator.tsx", parts: ["Separator"], group: "Components", height: 260,
    stories: [{ file: "ui/form.stories.tsx", name: "Primitives" }],
    summary: "A hairline between groups of content, horizontal or vertical.",
  },
  {
    name: "Skeleton", src: "ui/skeleton.tsx", parts: ["Skeleton"], group: "Components", height: 260,
    stories: [{ file: "ui/form.stories.tsx", name: "Primitives" }],
    summary: "A pulsing placeholder where content is still loading.",
    rules: ["Size it with classes to the shape of what is coming. Its pulse stops under reduced motion."],
  },
  {
    name: "Spinner", src: "ui/spinner.tsx", parts: ["Spinner"], group: "Components", height: 260,
    stories: [{ file: "ui/form.stories.tsx", name: "Primitives" }],
    summary: "An indeterminate wait, announced as “Loading”.",
    rules: ["It has `role=\"status\"` and `aria-label=\"Loading\"`; pass a more specific label where there is one."],
  },
  {
    name: "Switch", src: "ui/switch.tsx", parts: ["Switch"], group: "Components", height: 320,
    stories: [{ file: "ui/switch.stories.tsx", name: "Labelled" }, { file: "ui/switch.stories.tsx", name: "States" }, { file: "ui/switch.stories.tsx", name: "RightToLeft" }],
    summary: "An on/off setting that takes effect at once: a native checkbox with role=\"switch\".",
    rules: ["Name it with a `<label>` like any input. It submits with its form and works without JavaScript. For a labelled row with a description, use `SettingRow`."],
  },
  {
    name: "Segmented", src: "ui/segmented.tsx", parts: ["Segmented", "SegmentedOption"], group: "Components", height: 260,
    stories: [{ file: "ui/segmented.stories.tsx", name: "Default" }, { file: "ui/segmented.stories.tsx", name: "Disabled" }],
    summary: "A choice between a few options as one glass pill, with an indicator that slides to the chosen one: native radio buttons.",
    rules: ["Give it a `legend` that names the group (it is not shown) and give every option the same `name`. It submits with its form and works without JavaScript."],
  },
  {
    name: "Tabs", src: "ui/tabs.tsx", parts: ["Tabs", "TabsList", "TabsTrigger", "TabsContent"], group: "Components", height: 320,
    stories: [{ file: "ui/tabs.stories.tsx", name: "Default" }],
    summary: "One panel of several at a time, with an indicator that slides to the chosen tab.",
    rules: ["Give `TabsList` an `aria-label`. Arrow keys, Home and End move between tabs. The first tab is chosen on the server, so its panel is there before any script runs."],
  },
  {
    name: "Table", src: "ui/table.tsx", parts: ["Table", "TableHeader", "TableBody", "TableFooter", "TableHead", "TableRow", "TableCell", "TableCaption"], group: "Components", height: 420,
    stories: [{ file: "ui/table.stories.tsx", name: "Campaigns" }, { file: "ui/table.stories.tsx", name: "Wide" }],
    summary: "Rows of records (a queue, campaigns, posts) inside a named region that scrolls sideways from the keyboard.",
    rules: [
      "Give it a `label` (it names the scroll region) and a `TableCaption`; headers are `TableHead` with `scope=\"col\"`.",
      "A sortable column gets `sortHref` and `sort` on its `TableHead`: a link with a direction glyph, and `aria-sort`. The page does the sorting.",
    ],
  },
  {
    name: "Empty", src: "ui/empty.tsx", parts: ["Empty", "EmptyHeader", "EmptyMedia", "EmptyTitle", "EmptyDescription", "EmptyContent", "emptyMediaVariants"], group: "Components", height: 360,
    stories: [{ file: "ui/empty.stories.tsx", name: "NothingWaiting" }],
    summary: "An empty list or screen: what is missing, why, and the one thing to do next.",
    rules: ["The title says the state in words; the icon is decoration. Offer at most one action."],
  },
  {
    name: "AmbientBackdrop", src: "tankster/ambient-backdrop.tsx", parts: ["AmbientBackdrop"], group: "Tankster", height: 260,
    stories: [],
    custom: "AmbientBackdrop",
    summary: "The soft ember and rose glows that glass frosts over: decoration behind a screen.",
    rules: ["Put it first inside a `relative isolate` container. Text and controls never sit on the glow: put them on glass."],
  },
  {
    name: "CodeDisplay", src: "tankster/code-display.tsx", parts: ["CodeDisplay"], group: "Tankster", height: 200,
    stories: [{ file: "tankster/tankster.stories.tsx", name: "PairingCode" }],
    summary: "A one-time code shown to be typed elsewhere, spaced into groups.",
  },
  {
    name: "FactList", src: "tankster/fact-list.tsx", parts: ["FactList", "FactItem"], group: "Tankster", height: 380,
    stories: [{ file: "tankster/tankster.stories.tsx", name: "Facts" }, { file: "tankster/tankster.stories.tsx", name: "VerifiedPublisher" }],
    summary: "A recessed list of facts, each an icon, a strong line and a quieter one.",
  },
  {
    name: "Mark", src: "tankster/mark.tsx", parts: ["Mark"], group: "Tankster", height: 200,
    stories: [{ file: "tankster/tankster.stories.tsx", name: "Marks" }],
    summary: "The Tankster mark: a muted apex, an ember base and the signal pixel.",
    rules: ["Decorative by default; pass `title` to make it an image with that name. `live={false}` dims the signal. For the Tankster AI logo, use the logo kit (`@tanksterai/css/brand/*`)."],
  },
  {
    name: "Outcome", src: "tankster/outcome.tsx", parts: ["Outcome", "outcomeIconVariants"], group: "Tankster", height: 520,
    stories: [{ file: "tankster/outcome.stories.tsx", name: "Tones" }],
    summary: "The end of a flow, said so it cannot be missed: a large icon, a heading and what happened.",
    rules: ["Every flow ends on an outcome, in a `role=\"status\"` region, with focus moved to its heading. Use `level={1}` when it is the whole screen."],
  },
  {
    name: "SettingRow", src: "tankster/setting-row.tsx", parts: ["SettingGroup", "SettingRow"], group: "Tankster", height: 300,
    stories: [{ file: "tankster/tankster.stories.tsx", name: "Settings" }],
    summary: "A labelled switch with a description, in a recessed group of settings.",
  },
  {
    name: "StatusIndicator", src: "tankster/status-indicator.tsx", parts: ["StatusIndicator", "statusDotVariants"], group: "Tankster", height: 420,
    stories: [{ file: "tankster/tankster.stories.tsx", name: "Status" }],
    summary: "A status headline: a coloured dot and a title, with optional detail.",
  },
  {
    name: "Steps", src: "tankster/steps.tsx", parts: ["Steps", "Step"], group: "Tankster", height: 300,
    stories: [{ file: "tankster/steps.stories.tsx", name: "Pairing" }, { file: "tankster/steps.stories.tsx", name: "Failed" }],
    summary: "An ordered list of steps that numbers itself and says each state in words.",
    rules: ["Approved is not done: show the steps still to come with `Steps` until the flow really finishes."],
  },
  {
    name: "Actions", src: "tankster/actions.tsx", parts: ["Actions", "actionsVariants"], group: "Tankster", height: 260,
    stories: [{ file: "tankster/tankster.stories.tsx", name: "ActionRow" }],
    summary: "A row of buttons, spaced the same on one line and when it wraps on a phone.",
    rules: ["Two controls side by side always go in an `Actions`, never loose in text or in a row with no gap: a wrapped second button would land touching the first.", "The primary action comes first in the source (focus and reading order); `justify=\"end\"` puts the row at the end of a form or card."],
  },
  {
    name: "ActionCard", src: "tankster/action-card.tsx", parts: ["ActionCard", "ActionCardHeader", "ActionCardTitle", "ActionFacts", "ActionFact"], group: "Tankster", height: 420,
    stories: [{ file: "tankster/approval-card.stories.tsx", name: "Card" }, { file: "tankster/approval-card.stories.tsx", name: "CostsMoney" }],
    summary: "What an approval will do, in words: the server, the risk, a verb-first title and the facts (Effect, Undo, Cost, Asked by).",
    rules: ["Every approval leads with it (rule 15). The product builds its content from the request itself; an action it cannot describe gets a generic card, `high` risk, and \"not known\" for what it cannot know.", "Anything that costs money says so in the danger tone."],
  },
  {
    name: "RiskChip", src: "tankster/risk-chip.tsx", parts: ["RiskChip"], group: "Tankster", height: 160,
    stories: [{ file: "tankster/approval-card.stories.tsx", name: "RiskChips" }],
    summary: "The risk of an action (low, medium or high), said in words beside its colour.",
  },
  {
    name: "ClaimQuote", src: "tankster/claim-quote.tsx", parts: ["ClaimQuote"], group: "Tankster", height: 240,
    stories: [{ file: "tankster/approval-card.stories.tsx", name: "Claims" }],
    summary: "Someone else's words, labelled as a claim: the agent's reason for asking, or that it gave none.",
  },
  {
    name: "Site frame", src: "tankster/site.tsx",
    parts: ["SiteHeader", "SiteBrand", "SiteNav", "SiteNavLink", "SiteMenuGroup", "SiteMenuLink", "SiteFooter", "SiteFooterText", "SiteFooterLinks", "SiteFooterLink", "PageHeader", "PageEyebrow", "PageTitle", "PageLede"],
    group: "Tankster", height: 300,
    stories: [{ file: "tankster/site.stories.tsx", name: "Header" }, { file: "tankster/site.stories.tsx", name: "Footer" }],
    summary: "The frame of a public page: a header whose links fold into a Menu button on a phone, the footer, and the heading that opens a page.",
    rules: ["A page has one `SiteNav`: its menu is a native popover with a fixed id, so it works with no script.", "The current link is `current` (`aria-current=\"page\"`): heavier and underlined, never colour alone.", "One `PageTitle` (`h1`) per page."],
  },
  {
    name: "RichText", src: "tankster/rich-text.tsx", parts: ["RichText"], group: "Tankster", height: 300,
    stories: [{ file: "tankster/rich-text.stories.tsx", name: "NumberedList" }],
    summary: "Words with structure: paragraphs, numbered and bulleted lists, bold and inline code, for a value that is more than one line.",
    rules: ["The product builds plain `p`, `ol`, `ul`, `li`, `strong` and `code` elements from text, never from HTML; one list item per statement."],
  },
  {
    name: "AiCheck", src: "tankster/ai-check.tsx", parts: ["AiCheck", "AI_CHECK_LABEL"], group: "Tankster", height: 320,
    stories: [{ file: "tankster/approval-card.stories.tsx", name: "AiCheckStates" }],
    summary: "An AI's reading of a request, always labelled \"AI check: verify against the facts above\".",
    rules: ["An AI can only add warnings: on a mismatch the page also shows a destructive `Alert` above the actions."],
  },
  {
    name: "UncertaintyMeter", src: "tankster/uncertainty-meter.tsx", parts: ["UncertaintyMeter", "UNCERTAINTY_LABEL"], group: "Tankster", height: 360,
    stories: [{ file: "tankster/approval-card.stories.tsx", name: "UncertaintyLevels" }],
    summary: "How much of a request is understood, in words (Known, Partly known, Not known), with what nobody could explain listed under it.",
    rules: ["Only a deterministic reading of the request reaches `known`; an AI's reading reaches `partial` at most.", "An unknown is never shown as safe: it is hollow and dashed, not green and not red, and it sits beside the `RiskChip`, not instead of it."],
  },
  {
    name: "Evidence", src: "tankster/evidence.tsx", parts: ["Evidence"], group: "Tankster", height: 220,
    stories: [{ file: "tankster/approval-card.stories.tsx", name: "EvidenceClaims" }],
    summary: "A claim and the request field it came from, opened without JavaScript on the native `<details>`.",
    rules: ["The field and its value come from the request, read by the product; a claim that cites nothing real is dropped, not shown."],
  },
  {
    name: "AskPanel", src: "tankster/ask-panel.tsx", parts: ["AskPanel"], group: "Tankster", height: 520,
    stories: [
      { file: "tankster/ask-panel.stories.tsx", name: "NoQuestionsYet" },
      { file: "tankster/ask-panel.stories.tsx", name: "AnsweredAndWaiting" },
      { file: "tankster/ask-panel.stories.tsx", name: "LimitReached" },
      { file: "tankster/ask-panel.stories.tsx", name: "Refused" },
    ],
    summary: "The owner's questions to the agent under an approval: each question quoted as theirs, each answer as the agent's claim, and how many are left.",
    rules: ["The question is a native form posted to the approval page, with no script; the page's passkey step is added through `children`.", "At the limit the field is not shown, and the words say why."],
  },
  {
    name: "Floor", src: "tankster/floor.tsx", parts: ["FloorGrid", "FloorCorner", "FloorStation", "FloorLine", "FloorCell", "WorkToken"], group: "Tankster", height: 420,
    stories: [{ file: "tankster/floor.stories.tsx", name: "Grid" }, { file: "tankster/floor.stories.tsx", name: "Tokens" }],
    summary: "Work moving through stations: one line per stream of work, one column per station, each item a token that opens its details.",
    rules: ["Every state is said in words first (\"Held:\", \"Agent working:\"); the mark and the edge only repeat it.", "A station that does not run yet is dashed and empty, and says so once in its header; never fill it with placeholder text."],
  },
  {
    name: "LineStrip", src: "tankster/floor.tsx", parts: ["LineStrip"], group: "Tankster", height: 180,
    stories: [{ file: "tankster/floor.stories.tsx", name: "LineStrips" }],
    summary: "A line at a glance for a phone: one segment per station, with the same state in words under it.",
    rules: ["The segments are hidden from screen readers; the label is required and says what they show."],
  },
  {
    name: "BudgetRibbon", src: "tankster/floor.tsx", parts: ["BudgetRibbon", "BudgetItem"], group: "Tankster", height: 200,
    stories: [{ file: "tankster/floor.stories.tsx", name: "Budgets" }],
    summary: "Free allowances and spend as one ribbon, led by the next wall in words.",
    rules: ["Each meter is named with its budget and its state word, never only a colour."],
  },
  {
    name: "Scrubber", src: "tankster/floor.tsx", parts: ["Scrubber"], group: "Tankster", height: 160,
    stories: [{ file: "tankster/floor.stories.tsx", name: "Replay" }],
    summary: "A replay control: a native range input whose time is shown in an output and read as its value text.",
    rules: ["While a replay is shown, actions are off and the page says so."],
  },
  {
    name: "CommandBar", src: "tankster/floor.tsx", parts: ["CommandBar", "Plan", "PlanStep", "ContextPane"], group: "Tankster", height: 460,
    stories: [{ file: "tankster/floor.stories.tsx", name: "AskForAPlan" }],
    summary: "Asking an agent, and the plan it returns: a real form, numbered steps whose kind is said in words, in one pane beside the work.",
    rules: ["A plan's steps come from the product's action catalogue, never from model text; a step that cannot run yet says so.", "Every write step is approved on its own with the `ActionCard` first (rule 15)."],
  },
  {
    name: "RequestDetails", src: "tankster/request-details.tsx", parts: ["CodeBlock", "KeyValueTable", "ShortId", "shortenId"], group: "Tankster", height: 380,
    stories: [{ file: "tankster/approval-card.stories.tsx", name: "RequestDetails" }],
    summary: "The exact request (JSON, headers, long IDs), shown only inside the collapsed request details.",
    rules: ["Raw requests, JSON and IDs never appear on the screen itself: put them in a `Collapsible`.", "Wire every `ShortId` copy button: the page's script copies `data-copy` and says \"Copied.\" in its status region."],
  },
  {
    name: "Collapsible", src: "ui/collapsible.tsx", parts: ["Collapsible", "CollapsibleTrigger", "CollapsibleContent"], group: "Components", height: 260,
    stories: [{ file: "ui/collapsible.stories.tsx", name: "Default" }, { file: "ui/collapsible.stories.tsx", name: "Open" }],
    summary: "Content that opens and closes, on the native `<details>` and `<summary>`: it works without JavaScript.",
  },
  {
    name: "Stat", src: "tankster/stat.tsx", parts: ["StatGroup", "Stat"], group: "Tankster", height: 260,
    stories: [{ file: "tankster/console.stories.tsx", name: "MoneyStrip" }],
    summary: "Headline numbers (the money strip): each a label, a value that rises in, and a change said in words.",
    rules: [
      "Every `Stat` sits in a `StatGroup` (a description list).",
      "`trend` is the direction, `tone` whether it is good: a cost going up is `negative`. The words say both; the colour only adds.",
      "Give the value a new `key` when the number changes, so a live page replays its rise.",
    ],
  },
  {
    name: "Timeline", src: "tankster/timeline.tsx", parts: ["Timeline", "TimelineItem"], group: "Tankster", height: 420,
    stories: [{ file: "tankster/console.stories.tsx", name: "Activity" }],
    summary: "What happened, newest first: a time, a status in words, a title and detail.",
    rules: [
      "Pass `dateTime` (ISO 8601) with every `time`.",
      "A toned entry needs a `status` in words (a bare number is no state word), shown and read; a neutral one may leave it out or give a number. With no status, or one that is not words (blank, or only digits), a toned entry shows its tone's word (`toneLabel`) instead.",
    ],
  },
  {
    name: "Sparkline", src: "tankster/sparkline.tsx", parts: ["Sparkline", "sparklinePoints"], group: "Tankster", height: 240,
    stories: [{ file: "tankster/console.stories.tsx", name: "Trend" }],
    summary: "A small trend line, drawn on the server from SVG attributes; it draws in once.",
    rules: ["`label` says in words what the line shows, with the numbers that matter. Exact figures go in a `Table`."],
  },
  {
    name: "Nav", src: "tankster/nav.tsx", parts: ["Nav", "NavList", "NavItem", "NavLink", "NavInset"], group: "Tankster", height: 260,
    stories: [{ file: "tankster/console.stories.tsx", name: "Navigation" }],
    summary: "An app's main navigation: bottom tabs on a phone, a rail from `md` up.",
    rules: [
      "`placement=\"app\"` fixes it to the bottom on a phone (clear of the home indicator) and makes it a sticky rail on wider screens; end the page's content with a `NavInset` so nothing sits under the bar.",
      "The current page's link is `current` (it gets `aria-current=\"page\"` and an indicator). A `badge` is read with `badgeLabel`.",
    ],
  },
]

/**
 * The comments a source file carries for its readers: the first comment of the file, and the `//`
 * blocks and JSDoc at column 0 directly above an exported part, its variants or its props type.
 * Comments on internal helpers stay out. Each paragraph is one note.
 * @param {string} file under packages/react/src/components
 * @param {string[]} parts the family's exports
 */
export function sourceNotes(file, parts) {
  const lines = read(`${REACT_SRC}/${file}`).split("\n")
  /** @type {string[]} */
  const notes = []
  let first = true
  for (let i = 0; i < lines.length; i++) {
    /** @type {string[]} */
    let block = []
    if (lines[i].startsWith("//")) {
      while (i < lines.length && lines[i].startsWith("//")) block.push(lines[i++].replace(/^\/\/ ?/, ""))
    } else if (lines[i].startsWith("/**")) {
      for (; i < lines.length; i++) {
        block.push(lines[i].replace(/^\s*\/?\*+\/?\s?/, "").replace(/\s*\*\/$/, ""))
        if (lines[i].includes("*/")) {
          i++
          break
        }
      }
    } else continue
    while (i < lines.length && !lines[i].trim()) i++
    const declared = /^(?:export )?(?:function|const|type) (\w+)/.exec(lines[i] ?? "")?.[1]
    const describes = declared && (parts.includes(declared) || /Variants$|Props$/.test(declared))
    if (first || describes) {
      const text = block.join("\n").split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim())
      notes.push(...text.filter((n) => n && !/^(@ts-|eslint)/.test(n)))
    }
    first = false
    i--
  }
  return notes
}

/**
 * The type of a prop as the built declarations write it, where they do. It looks only inside the
 * part's own declaration (`declare function Part(...)` up to the next declaration), only at a line
 * that starts with the prop (never a JSDoc line that mentions it), and reads a type that spans
 * several lines (`errors?: Array<{ ... }>`) to its end by counting brackets.
 */
export function propType(/** @type {string} */ dts, /** @type {string} */ prop, /** @type {{ values?: string[] }} */ info, /** @type {string} */ part = "") {
  if (info.values) return info.values.map((v) => JSON.stringify(v)).join(" | ")
  let scope = dts
  const at = part ? dts.search(new RegExp(`declare (?:function|const) ${part}\\b`)) : -1
  if (at >= 0) {
    const next = dts.slice(at + 1).search(/\ndeclare (?:function|const) /)
    scope = next >= 0 ? dts.slice(at, at + 1 + next) : dts.slice(at)
  }
  const m = new RegExp(`^[ \\t]*${prop}\\??:[ \\t]*`, "m").exec(scope)
  if (m) {
    let depth = 0
    let i = m.index + m[0].length
    const start = i
    for (; i < scope.length; i++) {
      const c = scope[i]
      if (c === "=" && scope[i + 1] === ">") { i++; continue }
      if ("{[(<".includes(c)) depth++
      else if ("}])>".includes(c)) depth--
      else if (depth === 0 && (c === ";" || c === "\n")) break
    }
    const type = scope.slice(start, i).replace(/\s+/g, " ").trim()
    // CodeBlock's `json` is declared `unknown` in the source because it takes any JSON value: say so,
    // so a bare `unknown` in the output only ever means a type this script failed to find.
    if (type === "unknown" && prop === "json") return "string | number | boolean | null | object | unknown[]"
    return type
  }
  // Base UI's own props, which the declarations import rather than spell out.
  const BASE_UI = {
    className: "string | ((state: object) => string)",
    render: "React.ReactElement | ((props: object, state: object) => React.ReactElement)",
    nativeButton: "boolean",
    focusableWhenDisabled: "boolean",
    orientation: "\"horizontal\" | \"vertical\"",
  }
  return BASE_UI[/** @type {keyof typeof BASE_UI} */ (prop)] ?? "unknown"
}

/**
 * components/index.d.ts: one <Part>Props interface and declaration per export, for the page's cards.
 * @param {Family[]} [shown] the families this build shows (releasedFamilies)
 */
export function declarations(shown = releasedFamilies()) {
  const api = readJson("api/public-api.json").components
  const lines = [
    `// ${TITLE}: the types of window.${NAMESPACE}, generated by scripts/design-artifact.mjs from @tanksterai/react's`,
    "// declarations and api/public-api.json. Every component also takes its element's normal attributes",
    "// (except `style`: products render under a nonce-only CSP that blocks style attributes).",
    "import type * as React from \"react\"",
    "",
  ]
  /** @type {string[]} */
  const members = []
  for (const family of shown) {
    const dts = readFileSync(path.join(ROOT, "packages/react/dist/components", family.src.replace(/\.tsx$/, ".d.ts")), "utf8")
    for (const part of family.parts) {
      const entry = api[part]
      // releasedFamilies keeps only exported parts, so this fires only for families passed in unfiltered.
      if (!entry) throw new Error(`${part} is not in api/public-api.json`)
      members.push(`${part}: typeof ${part}`)
      if (entry.kind === "value") {
        const declared = new RegExp(`declare const ${part}(?:: ([^;\\n=]+)| = ("[^"\\n]*"|[\\d.]+|true|false))`).exec(dts)
        if (!declared) throw new Error(`no declaration for ${part} in ${family.src}`)
        lines.push(`export declare const ${part}: ${(declared[1] ?? declared[2]).trim()}`, "")
        continue
      }
      if (entry.kind === "function" && !/Variants$/.test(part)) {
        // A helper, not a variant function: copy its signature from the built declarations.
        const signature = new RegExp(`declare function ${part}(\\([^\\n]*\\): [^;\\n]+)`).exec(dts)?.[1]
        if (!signature) throw new Error(`no declaration for ${part} in ${family.src}`)
        lines.push(`export declare function ${part}${signature}`, "")
        continue
      }
      if (entry.kind === "function") {
        lines.push(`/** Returns the class names of ${/^[AEIOU]/.test(family.name) ? "an" : "a"} ${family.name} variant. */`, `export declare function ${part}(props?: Record<string, string | null | undefined>): string`, "")
        continue
      }
      const props = Object.entries(entry.props)
      lines.push(`export interface ${part}Props {`)
      for (const [prop, info] of props) lines.push(`  ${prop}${info.optional ? "?" : ""}: ${propType(dts, prop, info, part)}`)
      if (!props.some(([prop]) => prop === "children")) lines.push("  children?: React.ReactNode")
      lines.push("}", `export declare function ${part}(props: ${part}Props): React.ReactElement`, "")
    }
  }
  lines.push(`declare global { interface Window { ${NAMESPACE}: { ${members.join("; ")} } } }`, "")
  return lines.join("\n")
}

/**
 * What a family's stories file exports in this checkout, or undefined when the file is not there.
 * @param {string} file
 * @returns {string | undefined}
 */
function checkoutStories(file) {
  const full = path.join(ROOT, REACT_SRC, file)
  return existsSync(full) ? readFileSync(full, "utf8") : undefined
}

/** A TSX file's syntax tree: what the code says, whatever its comments and strings quote. */
const parse = (/** @type {string} */ source) => ts.createSourceFile("source.tsx", source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX)

/**
 * What a stories file declares at its top level, and what it exports under which name.
 * @param {import("typescript-api").SourceFile} file
 */
function storyModule(file) {
  /** Every top-level name to its declaration. @type {Map<string, import("typescript-api").Node>} */
  const declared = new Map()
  /** Exported name to the local one. A re-export from another module is no story of this file's. @type {Map<string, string>} */
  const exported = new Map()
  /** @type {import("typescript-api").Expression | undefined} */
  let meta
  for (const statement of file.statements) {
    /** @type {string[]} */
    const names = []
    /** @type {(name: import("typescript-api").BindingName, owner: import("typescript-api").Node) => void} */
    const bind = (name, owner) => {
      if (ts.isIdentifier(name)) {
        declared.set(name.text, owner)
        names.push(name.text)
      } else for (const e of name.elements) if (ts.isBindingElement(e)) bind(e.name, owner)
    }
    if (ts.isVariableStatement(statement)) for (const d of statement.declarationList.declarations) bind(d.name, d)
    else if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name) bind(statement.name, statement)
    else if (ts.isExportAssignment(statement)) meta = statement.expression
    else if (ts.isExportDeclaration(statement) && !statement.isTypeOnly && !statement.moduleSpecifier && statement.exportClause && ts.isNamedExports(statement.exportClause)) {
      for (const e of statement.exportClause.elements) if (!e.isTypeOnly) exported.set(e.name.text, (e.propertyName ?? e.name).text)
    }
    if (ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) for (const name of names) exported.set(name, name)
  }
  return { declared, exported, meta }
}

/** What a stories file exports, by name: only real exports of its own values. */
export const storyExports = (/** @type {string} */ source) => [...storyModule(parse(source)).exported.keys()]

/**
 * The component exports a story needs to render: every name its file imports from the components that is
 * used by the story, by the file's meta, or by any helper either of them reaches, wherever the helper is
 * declared. Types and the play function are left out: a preview runs neither. So is the meta's `component`
 * for a story with its own `render`, which the preview calls instead. A namespace import (`import * as Parts`)
 * counts each member it is asked for; one used whole could need any part, so it is an error.
 * @param {string} source the stories file
 * @param {string} name the story's export
 * @returns {string[]}
 */
export function storyNeeds(source, name) {
  const file = parse(source)
  const { declared, exported, meta } = storyModule(file)
  /** Local name to the component export it stands for. @type {Map<string, string>} */
  const imported = new Map()
  /** The local names of namespace imports of the components. @type {Set<string>} */
  const namespaces = new Set()
  /** @type {import("typescript-api").Node[]} */
  const queue = meta ? [meta] : []
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement)) continue
    const from = /** @type {import("typescript-api").StringLiteral} */ (statement.moduleSpecifier).text
    const clause = statement.importClause
    // The bundler reads these modules from the release's bundle (see bundle()); anything else is bundled itself.
    if (!clause || clause.isTypeOnly || !/^(?:\.\.?\/|@\/|@tanksterai\/react$)/.test(from) || /\.stories$|^(?:\.\.\/){3,}/.test(from)) continue
    if (clause.name) imported.set(clause.name.text, "default")
    if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) namespaces.add(clause.namedBindings.name.text)
    else if (clause.namedBindings) for (const e of clause.namedBindings.elements) if (!e.isTypeOnly) imported.set(e.name.text, (e.propertyName ?? e.name).text)
  }
  /** @type {Set<string>} */
  const needs = new Set()
  /** @type {Set<string>} */
  const seen = new Set()
  const use = (/** @type {string} */ id) => {
    if (namespaces.has(id)) throw new Error(`story ${name}: it uses all of the namespace import ${id}, so which components it needs cannot be told: name the members (${id}.Button)`)
    const part = imported.get(id)
    if (part) needs.add(part)
    const declaration = declared.get(id)
    if (declaration && !seen.has(id)) {
      seen.add(id)
      queue.push(declaration)
    }
  }
  /** @type {(node: import("typescript-api").Node) => void} */
  const walk = (node) => {
    if (ts.isExpressionWithTypeArguments(node)) return walk(node.expression)
    if (ts.isTypeNode(node)) return
    if (ts.isObjectLiteralElementLike(node) && node.name) {
      const key = node.name.getText(file)
      if ((key === "play" && configs.has(node.parent)) || (key === "component" && ownRender && node.parent === metaObject)) return
      if (ts.isShorthandPropertyAssignment(node)) return use(key)
      ts.forEachChild(node, (child) => (child === node.name && !ts.isComputedPropertyName(child) ? undefined : walk(child)))
      return
    }
    const member = ts.isPropertyAccessExpression(node) ? node.name.text : ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
    if (member !== undefined) {
      const of = /** @type {import("typescript-api").PropertyAccessExpression} */ (node).expression
      if (ts.isIdentifier(of) && namespaces.has(of.text)) return void needs.add(member)
    }
    if (ts.isJsxAttribute(node)) return node.initializer ? walk(node.initializer) : undefined
    if (ts.isPropertyAccessExpression(node)) return walk(node.expression)
    if (ts.isIdentifier(node)) return use(node.text)
    ts.forEachChild(node, walk)
  }
  /** The object literal an expression is, or that the name it gives is declared as. @type {(node?: import("typescript-api").Node) => import("typescript-api").ObjectLiteralExpression | undefined} */
  const literal = (node) => {
    while (node && (ts.isSatisfiesExpression(node) || ts.isAsExpression(node) || ts.isParenthesizedExpression(node))) node = node.expression
    if (node && ts.isIdentifier(node)) node = declared.get(node.text)
    if (node && ts.isVariableDeclaration(node)) return literal(node.initializer)
    return node && ts.isObjectLiteralExpression(node) ? node : undefined
  }
  const local = exported.get(name) ?? name
  const metaObject = literal(meta)
  // Only the meta and the stories have a play function; a `play` or `component` in a helper's data is just data.
  /** @type {Set<import("typescript-api").Node | undefined>} */
  const configs = new Set([meta, ...[...exported.values()].map((n) => declared.get(n))].map(literal))
  const ownRender = Boolean(literal(declared.get(local))?.properties.some((p) => p.name?.getText(file) === "render"))
  use(local)
  for (let node = queue.pop(); node; node = queue.pop()) walk(node)
  return [...needs].sort()
}

/**
 * The families this build can show, and what it leaves out. The generator comes from main but runs
 * against the latest release, which may lack components, parts or stories main has since added: keep
 * only the parts api/public-api.json exports and the stories the release's stories files export that need
 * nothing the release lacks, of any family (see storyNeeds), and drop a family left with no parts. A family that had stories and is left with none is an error: its
 * preview would render nothing. A rule that names a part the build lacks goes too. So is a build that lacks a component every preview is framed with. (The "every export has a card" check still runs against all of FAMILIES.)
 * @param {{ components: Record<string, unknown> }} [api]
 * @param {(file: string) => string | undefined} [storySource] a stories file's source in the build
 * @returns {{ families: Family[], omitted: Omitted }}
 */
export function releasePlan(api = readJson("api/public-api.json"), storySource = checkoutStories) {
  /** @type {Omitted} */
  const omitted = { families: [], parts: [], stories: [], rules: [] }
  /** @type {Map<string, string | undefined>} */
  const sources = new Map()
  const sourceOf = (/** @type {string} */ file) => {
    if (!sources.has(file)) sources.set(file, storySource(file))
    return sources.get(file)
  }
  const exportsStory = (/** @type {{ file: string, name: string }} */ story) => {
    const source = sourceOf(story.file)
    return source !== undefined && storyExports(source).includes(story.name)
  }
  const missing = new Set(FAMILIES.flatMap((f) => f.parts).filter((part) => !(part in api.components)))
  // A rule names parts in code spans (`PageTitle`, `<Button type="submit">`), so plain words never match.
  const names = (/** @type {string} */ rule) => [...rule.matchAll(/`([^`]+)`/g)].flatMap((m) => m[1].match(/\w+/g) ?? [])
  // The preview takes the components from the release's bundle, so what it lacks would render as undefined.
  const lacks = (/** @type {string} */ part) => !(part in api.components) && part !== "cn"
  /** @type {Family[]} */
  const families = []
  for (const family of FAMILIES) {
    const parts = family.parts.filter((part) => part in api.components)
    if (!parts.length) {
      omitted.families.push(family.name)
      continue
    }
    for (const part of family.parts) if (!parts.includes(part)) omitted.parts.push(`${family.name}: ${part}`)
    const stories = family.stories.filter((story) => exportsStory(story) && !storyNeeds(sourceOf(story.file) ?? "", story.name).some(lacks))
    for (const story of family.stories) if (!stories.includes(story)) omitted.stories.push(`${family.name}: ${story.file} ${story.name}`)
    if (family.stories.length && !stories.length) {
      throw new Error(`${family.name}: this build has none of its stories (${family.stories.map((s) => `${s.file} ${s.name}`).join(", ")}), so its preview would be empty`)
    }
    const rules = family.rules?.filter((rule) => !names(rule).some((n) => missing.has(n)))
    for (const rule of family.rules ?? []) if (!rules?.includes(rule)) omitted.rules.push(`${family.name}: ${rule}`)
    const shown = { ...family, parts, stories, ...(rules && { rules }) }
    // The preview's own frame is built from components too (the backdrop behind every one).
    const frame = /import \{([^}]*)\} from "@tanksterai\/react"/.exec(entryFor(shown))?.[1].split(",").map((n) => n.trim()) ?? []
    const absent = frame.filter(lacks)
    if (absent.length) throw new Error(`${family.name}: its preview is built with ${absent.join(", ")}, which this build lacks`)
    families.push(shown)
  }
  return { families, omitted }
}

/**
 * The families this build can show (see releasePlan).
 * @param {{ components: Record<string, unknown> }} [api]
 * @param {(file: string) => string | undefined} [storySource]
 * @returns {Family[]}
 */
export function releasedFamilies(api, storySource) {
  return releasePlan(api, storySource).families
}

/**
 * What a sync leaves out, in words, or "" when it leaves out nothing.
 * @param {Omitted} omitted
 */
export function omissionNote(omitted) {
  const lines = [
    omitted.families.length ? `  families: ${omitted.families.join(", ")}` : "",
    omitted.parts.length ? `  parts: ${omitted.parts.join(", ")}` : "",
    omitted.stories.length ? `  stories: ${omitted.stories.join(", ")}` : "",
    ...omitted.rules.map((rule) => `  rule: ${rule}`),
  ].filter(Boolean)
  return lines.length ? `left out, because this build lacks them:\n${lines.join("\n")}` : ""
}

/** components/<Name>/README.md */
export function familyReadme(/** @type {Family} */ family) {
  const api = readJson("api/public-api.json")
  const dts = readFileSync(path.join(ROOT, "packages/react/dist/components", family.src.replace(/\.tsx$/, ".d.ts")), "utf8")
  const notes = sourceNotes(family.src, family.parts)
  const slots = api.slots.filter((/** @type {string} */ s) => family.parts.some((p) => s === kebab(p) || s.startsWith(`${kebab(p)}-`)))
  const out = [`# ${family.name}`, "", family.summary, ""]
  if (family.rules?.length) out.push("## Use it", "", ...family.rules.map((r) => `- ${r}`), "")
  if (notes.length) out.push("## From the source", "", ...notes.map((n) => `> ${n}`).flatMap((n) => [n, ""]))
  out.push("## Props", "")
  for (const part of family.parts) {
    const entry = api.components[part]
    if (entry.kind === "value") {
      out.push(`- \`${part}\`: a constant the component uses, exported so a product can show or test the same text.`, "")
      continue
    }
    if (entry.kind === "function") {
      out.push(`- \`${part}(props)\`: the class names of a variant, for styling another element the same way.`)
      continue
    }
    const props = Object.entries(entry.props)
    out.push(`**${part}**${props.length ? "" : ": no props of its own."}`, "")
    if (props.length) {
      out.push("| Prop | Type |", "| --- | --- |")
      for (const [prop, info] of props) {
        out.push(`| \`${prop}${info.optional ? "?" : ""}\` | \`${propType(dts, prop, info, part).replace(/\|/g, "\\|")}\` |`)
      }
      out.push("")
    }
  }
  out.push("Every part also takes its element's normal attributes, except `style`.", "")
  if (slots.length) out.push(`Data slots: ${slots.map((/** @type {string} */ s) => `\`${s}\``).join(", ")}.`, "")
  const stories = family.stories.map((s) => s.name)
  out.push(
    "## In the repository",
    "",
    `- Source: \`${REACT_SRC}/${family.src}\``,
    stories.length ? `- Stories shown here: ${stories.join(", ")} (\`${REACT_SRC}/${family.stories[0].file}\`)` : "- No story of its own: Storybook puts every story on it.",
    "- Products import it from `@tanksterai/react`; Worker pages copy its recipe from `@tanksterai/css/recipes/`.",
    "",
  )
  return out.join("\n")
}

const kebab = (/** @type {string} */ s) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()

// ---------------------------------------------------------------------------------------------------
// Scripts: the component bundle, React 19, and each card's preview
// ---------------------------------------------------------------------------------------------------

/** A script that is safe to inline in <script>: nothing in it can end the element. */
function inlineSafe(/** @type {string} */ code, /** @type {string} */ what) {
  const safe = code.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "\\x3C!--")
  if (/<\/script|<!--/i.test(safe)) throw new Error(`${what}: still has </script or <!--`)
  return safe
}

/** The JSX runtime over the React global, so the bundles carry no copy of React. */
const JSX_SHIM = `import { createElement, Fragment } from "react"
export { Fragment }
export function jsx(type, props, key) { return createElement(type, key === undefined ? props : { ...props, key }) }
export const jsxs = jsx
export const jsxDEV = jsx
`
/**
 * React, ReactDOM and the components come from the page's globals. As CommonJS modules, so that a
 * dependency's require("react") (use-sync-external-store, react-dom itself) resolves too.
 */
const GLOBALS = {
  react: "module.exports = window.React\n",
  "react-dom": "module.exports = window.ReactDOM\n",
  "react-dom/client": "module.exports = window.ReactDOM\n",
  "@tanksterai/react": `module.exports = window.${NAMESPACE}\n`,
}
/** @type {import("vite").Plugin} */
const globalsPlugin = {
  name: "page-globals",
  enforce: "pre",
  resolveId(id) {
    return id in GLOBALS ? `\0global:${id}` : null
  },
  load(id) {
    return id.startsWith("\0global:") ? GLOBALS[/** @type {keyof typeof GLOBALS} */ (id.slice("\0global:".length))] : null
  },
}
/** Rolldown's notes on "use client" directives, which mean nothing in a classic script. */
/** @type {NonNullable<import("vite").Rollup.InputOptions["onLog"]>} */
const quiet = (level, log, handler) => {
  if (log.code !== "MODULE_LEVEL_DIRECTIVE") handler(level, log)
}

/** What the stories import from Storybook for their play functions, which never run here. */
const STORYBOOK_STUB = `const noop = () => {}
const chain = new Proxy(noop, { get: () => chain, apply: () => chain })
export const fn = () => noop
export const expect = chain
export const userEvent = chain
export const fireEvent = chain
export const within = () => chain
export const waitFor = noop
`

/**
 * Bundles one entry into a classic script with Vite (Rolldown): React, react-dom and the components
 * are read from the page's globals.
 * @param {string} entry file path
 * @param {{ name?: string, components?: boolean }} options `components`: resolve the stories' component
 *   imports to window.EmberGlass rather than bundling the source again
 */
async function bundle(entry, { name, components = false }) {
  const { build } = await import("vite")
  const REACT_SRC_ABS = path.join(ROOT, REACT_SRC)
  const LIB_ABS = path.join(ROOT, "packages/react/src/lib")
  /** @type {import("vite").Plugin} */
  const plugin = {
    name: "design-artifact",
    enforce: "pre",
    async resolveId(id, importer) {
      if (id === "react/jsx-runtime" || id === "react/jsx-dev-runtime") return "\0jsx"
      if (id === "storybook/test") return "\0storybook-test"
      if (id === "#trusted-events") return "\0trusted-events"
      if (components && importer && id !== "@tanksterai/react") {
        const target = id.startsWith("@/") ? path.join(ROOT, "packages/react/src", id.slice(2)) : id.startsWith(".") ? path.resolve(path.dirname(importer), id) : null
        if (target && (target.startsWith(REACT_SRC_ABS) || target.startsWith(LIB_ABS)) && !/\.stories$|\.stories\.tsx$/.test(target)) return "\0global:@tanksterai/react"
      }
      return null
    },
    load(id) {
      if (id === "\0jsx") return JSX_SHIM
      if (id === "\0storybook-test") return STORYBOOK_STUB
      if (id === "\0trusted-events") return "export const trustedUserEvent = null\n"
      return null
    },
  }
  const result = await build({
    root: ROOT,
    configFile: false,
    publicDir: false,
    logLevel: "warn",
    plugins: [plugin, globalsPlugin],
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    resolve: { alias: [] },
    build: {
      write: false,
      minify: true,
      sourcemap: false,
      lib: { entry, formats: ["iife"], name: name ?? "__preview", fileName: () => "out.js" },
      rollupOptions: { onLog: quiet },
    },
  })
  const outputs = Array.isArray(result) ? result : [result]
  // @ts-ignore: a non-watch build returns its output
  const chunk = outputs[0].output.find((/** @type {{ type: string }} */ o) => o.type === "chunk")
  return chunk.code
}

/** React and ReactDOM 19 as classic scripts assigning window.React and window.ReactDOM. */
async function reactLibraries(/** @type {string} */ tmp) {
  writeFileSync(path.join(tmp, "react.mjs"), 'import * as React from "react"\nexport default React\n')
  writeFileSync(path.join(tmp, "react-dom.mjs"), 'import * as DOM from "react-dom"\nimport * as Client from "react-dom/client"\nexport default { ...DOM, ...Client }\n')
  const { build } = await import("vite")
  /** @param {string} file @param {string} name @param {import("vite").Plugin[]} plugins */
  const one = async (file, name, plugins) => {
    const result = await build({
      root: ROOT, configFile: false, publicDir: false, logLevel: "warn",
      plugins,
      define: { "process.env.NODE_ENV": JSON.stringify("production") },
      build: {
        write: false, minify: true, sourcemap: false,
        lib: { entry: path.join(tmp, file), formats: ["iife"], name, fileName: () => "out.js" },
        rollupOptions: { output: { exports: "default" } },
      },
    })
    // @ts-ignore
    return (Array.isArray(result) ? result : [result])[0].output[0].code
  }
  /** @type {import("vite").Plugin} */
  const reactGlobal = { name: "react-global", enforce: "pre", resolveId: (id) => (id === "react" ? "\0global:react" : null), load: (id) => (id === "\0global:react" ? GLOBALS.react : null) }
  return { react: await one("react.mjs", "React", []), reactDom: await one("react-dom.mjs", "ReactDOM", [reactGlobal]) }
}

/** The classes the preview frame uses around each story: all must be in the compiled stylesheet. */
const FRAME_CLASSES = ["relative", "isolate", "flex", "flex-col", "items-center", "justify-center", "gap-3", "gap-6", "p-6", "glass", "rounded-2xl"]

/** The runtime each preview mounts its stories with: the same frame Storybook puts them in. */
function previewEntry(/** @type {Family} */ family) {
  const imports = [...new Set(family.stories.map((s) => s.file))]
  const lines = [
    'import { createElement as h } from "react"',
    'import { createRoot } from "react-dom/client"',
    'import { AmbientBackdrop } from "@tanksterai/react"',
    ...imports.map((file, i) => `import * as m${i} from ${JSON.stringify(path.join(ROOT, REACT_SRC, file))}`),
    `const stories = [${family.stories.map((s) => `[m${imports.indexOf(s.file)}, ${JSON.stringify(s.name)}]`).join(", ")}]`,
    `function frame(surface, child) {
  return h("div", { className: "flex items-center justify-center" },
    surface === "none" ? child : h("div", { className: "glass rounded-2xl p-6" }, child))
}
function View({ meta, story }) {
  const args = { ...(meta.args || {}), ...(story.args || {}) }
  return story.render ? story.render(args, { args }) : h(meta.component, args)
}
const items = stories.map(([m, name]) => {
  const meta = m.default, story = m[name]
  if (!story) throw new Error("no story " + name)
  const surface = (story.parameters && story.parameters.surface) || (meta.parameters && meta.parameters.surface)
  return h("section", { key: name, "aria-label": story.name || name, className: "flex flex-col gap-3" },
    frame(surface, h(View, { meta, story })))
})
// One backdrop behind every story, as Storybook puts each story on the glow.
createRoot(document.getElementById("root")).render(
  h("div", { className: "relative isolate flex flex-col gap-6 p-6" }, h(AmbientBackdrop), items))`,
  ]
  return lines.join("\n")
}

/** The AmbientBackdrop card, which has no story of its own: a glass panel over the glow. */
const BACKDROP_ENTRY = `import { createElement as h } from "react"
import { createRoot } from "react-dom/client"
import { AmbientBackdrop, Card, CardHeader, CardTitle, CardDescription } from "@tanksterai/react"
createRoot(document.getElementById("root")).render(
  h("div", { className: "relative isolate flex items-center justify-center p-6" },
    h(AmbientBackdrop),
    h(Card, { size: "sm" }, h(CardHeader, null, h(CardTitle, null, "Glass over the glow"), h(CardDescription, null, "The backdrop is decoration: text sits on the card.")))))
`

/** The script a family's preview runs. */
const entryFor = (/** @type {Family} */ family) => (family.custom === "AmbientBackdrop" ? BACKDROP_ENTRY : previewEntry(family))

const previewDocument = (/** @type {Family} */ family, /** @type {string} */ script) =>
  [
    `<!-- @dsCard group="${family.group}" height=${family.height} -->`,
    "<!doctype html>",
    '<html lang="en-GB">',
    `<head><meta charset="utf-8"><title>${family.name}</title></head>`,
    "<body>",
    '<div id="root"></div>',
    `<script>${inlineSafe(script, `${family.name} preview`)}</script>`,
    "</body>",
    "</html>",
    "",
  ].join("\n")

// ---------------------------------------------------------------------------------------------------
// The brand book and the cover
// ---------------------------------------------------------------------------------------------------

/** A section of the agent guide, by its heading, with its headings one level down. */
function guideSection(/** @type {string} */ guide, /** @type {string} */ heading) {
  const start = guide.indexOf(`\n## ${heading}\n`)
  if (start < 0) throw new Error(`agent guide: no "## ${heading}" section`)
  const end = guide.indexOf("\n## ", start + 4)
  return guide.slice(start + 1, end < 0 ? undefined : end).trim().replace(/^## /, "### ")
}

function readme(/** @type {{ version: string, ref: string, sha: string }} */ info) {
  // The guide this build ships, not the one this script's checkout of agents.mjs would write.
  const guide = read("packages/css/AGENTS.md")
  const spring = readJson("packages/tokens/dist/tokens.json").shared["--easing-spring"]
  return `Ember Glass is the look of every Tankster AI product: warm charcoal and paper grounds, an ember primary, a mint signal, and frosted glass over soft ember and rose glows. It ships as three packages released together at one version (now ${info.version}): \`@tanksterai/tokens\`, \`@tanksterai/css\` and \`@tanksterai/react\`. This page shows release ${info.ref} (commit ${info.sha}) and is regenerated from the repository on every release, so change the repository, never the page.

## Content fundamentals

- Write UK English and set \`lang="en-GB"\` on every \`<html>\`.
- Sentence case everywhere, and short verbs on buttons: “Allow”, “Deny”, “Unpair”, “Sync now”, “Open settings”.
- Say every state in words, never only in colour. A done step reads “Done:” to a screen reader, a failed one “Failed:”; a status has a title (“Connected”), an outcome a heading (“Approved”).
- Speak to the person as “you”; the product is not “I”. No emoji, no exclamation marks.
- Products own their words; this system owns how they look.

## Visual foundations

### Colour

Every colour is an OKLCH role, defined once in \`@tanksterai/tokens\` and aliased by the dark and light themes. The primitives (\`char-*\`, \`paper-*\`, \`ember-*\`, \`mint-*\` …) exist only for the roles to alias: products use the roles, through Tailwind (\`bg-primary\`, \`text-muted-foreground\`) or \`var(--role)\`, never a raw value or a palette class.

- **Grounds:** \`background\` (warm charcoal \`char-145\` in dark, warm paper \`paper-975\` in light), \`popover\` (opaque elevated), \`surface-raised\` (controls lifted off a popover), \`muted\` and \`secondary\` fills, \`accent\` for hover.
- **Text:** \`foreground\`, and \`muted-foreground\` for secondary text. Both, and \`brand-text\`, \`signal\`, \`success\`, \`warning\` and \`destructive\`, hold 4.5:1 on every surface in both themes.
- **Ember:** \`primary\` is the one action a screen is for and the on state of a switch; \`primary-foreground\` is its text. \`brand-text\` is ember as text and icons.
- **Mint signal:** \`signal\` means live (paired, online, running now); \`ring\` is the focus ring, the same mint.
- **States:** \`success\` (done, as wanted), \`warning\` (needs attention, or did not happen), \`destructive\` (failed, or will delete). Tints of them are \`color-mix\` over \`popover\`, so text keeps its contrast.
- **Edges:** \`input\` is every control edge (3:1). \`border\` is a hairline and \`line\` an opaque divider: decoration, never a control edge.
- **Charts:** \`chart-1\` … \`chart-5\` (ember, mint, amber, rose, azure).
- **Data visualisation:** \`series-1\` … \`series-6\` in that order (at most six series; each also gets its own line style or marker and a direct label, never colour alone), \`ramp-1\` … \`ramp-5\` for a sequential scale, \`diverge-low\` and \`diverge-high\` for a diverging one, \`gridline\` for gridlines and ticks. Each series, ramp step and diverging end reaches 3:1 as a graphic on every chart surface; series reach 4.5:1 as label text. \`gridline\` has its own floor of 1.5:1 and must stay quieter than every series: it is not held to 3:1. A chart's title and description ids must be unique on the page: the figure takes its own id, names itself with \`aria-labelledby\` and describes itself with \`aria-describedby\`, and a copied recipe gives each chart its own id. See \`Patterns/Chart\`.
- The products default to dark (\`:root\`) and follow the system's light preference; \`.dark\`, \`.light\` or \`data-theme\` force one.

### Glass and surfaces

- Panels are glass: the \`glass\` class (fill \`glass\`, edge \`glass-border\`, the \`shadow-glass\`, a \`glass-blur\` backdrop blur at \`glass-saturate\`). Inside glass, group rows on \`glass-inset\` (fill \`inset\`).
- Glass turns opaque by itself where backdrop-filter is missing and under \`prefers-reduced-transparency\`, \`prefers-contrast: more\` and forced colours. Never re-implement it, and never make an exception for one product.
- Text and controls sit on a surface: \`background\`, glass, glass-inset, \`popover\` or \`surface-raised\`. The \`AmbientBackdrop\` glows (\`glow-1\`, \`glow-2\`) are decoration that only ever sits behind glass.

### Type

- Geist for everything, Geist Mono for codes, keys and step numbers; both self-hosted from \`@tanksterai/css\` (SIL OFL 1.1), never a font CDN.
- Body text is 14 px (\`body\`); details are 12 px in \`muted-foreground\` (\`detail\`); headings are semibold with tight tracking (\`card-title\`, \`status-title\`, \`outcome-title\`).
- A one-time code is \`code\`: Geist Mono at 30 px, widely tracked, in groups of four.

### Space, radius and layout

- Components use Tailwind's spacing (0.25 rem steps). Plain CSS uses \`space-1\` … \`space-7\` (4–48 px).
- Corners follow \`radius\` (0.875 rem, \`rounded-lg\`): inputs and buttons \`rounded-lg\`, alerts and inset groups \`rounded-xl\`, cards and panels \`rounded-2xl\`, badges fully round.
- A popup is 360 px wide; cards there take \`size="sm"\`.

### Motion

- \`duration-fast\` (150 ms) for hover and press, \`duration-base\` (250 ms) for state changes, \`duration-slow\` (450 ms) for entrances, eased with \`easing-out\`.
- Entrances rise on a spring: \`--easing-spring\` is \`${spring}\`.
- The live signal pulses three times, then rests. Every animation and transition stops under \`prefers-reduced-motion\`.

### Focus, states and accessibility

- Focus is a 3 px \`ring\` (mint) offset from the \`background\`; forced-colours mode replaces it with a system-colour outline.
- Disabled controls fade to half opacity; only inactive controls fade (WCAG 1.4.3's exemption).
- Every flow ends on an \`Outcome\`, never a greyed-out button.
- No inline \`style\` anywhere: products render under a nonce-only CSP, so variation is classes and data attributes.

## Iconography

- Icons are lucide-react (the shadcn/ui set), 16 px by default (\`size-4\`), in the text colour or a role (\`text-brand-text\`, \`text-success\`). They are always \`aria-hidden\`: the words carry the meaning.
- The Tankster mark is the \`Mark\` component (a muted apex, an ember base, the mint signal pixel); \`assets/Logos/tankster-mark-dark.svg\` and \`-light.svg\` are drawn from it, for dark and light grounds. The Tankster AI logo is the logo kit, \`@tanksterai/css/brand/*\`; its lightning T is the favicon.

## Rules every product follows

These are the agent guide's rules (\`@tanksterai/css/AGENTS.md\`), word for word.

${guideSection(guide, "Rules")}

${guideSection(guide, "Using the components and recipes")}

## Using this page's files

- Products install the packages; they never copy from this page. \`components/bundle.css\` is \`@tanksterai/css\`'s \`tankster.css\` ${info.version} as released, and \`components/bundle.js\` is \`@tanksterai/react\` ${info.version} as one classic script assigning \`window.${NAMESPACE}\`, reading React 19 from \`window.React\` and \`window.ReactDOM\` (\`components/lib/\`).
- Each component card's preview mounts that component's own stories from the repository, on a glass panel over the ambient backdrop, as Storybook shows them.

## Not synced

- \`--easing-spring\` (a linear() curve too long for a token here: it is quoted above), the \`--tk-*\` migration aliases (removed in 2.0.0), and the \`glow-primary\`, \`glow-signal\` and \`orbit\` utilities (they mix colours with color-mix(); they are in \`bundle.css\`).
- The Geist subsets other than Latin (Latin Extended, Cyrillic, Vietnamese, symbols) are in \`@tanksterai/css/fonts\`, not on this page.
- The foundation and pattern stories (\`stories/\`: the approval screens, the consent page, the relay popup) and the head and document recipes stay in Storybook and \`@tanksterai/css/recipes/\`.
`
}

/** The cover: the palette as blocks, the signal pixel as the pattern, the name on the ground. */
function cover() {
  return `<!-- @dsCard height=300 -->
<!doctype html>
<html lang="en-GB">
<head><meta charset="utf-8"><title>Ember Glass</title>
<style>
  html, body { margin: 0; }
  .cover { position: relative; width: 960px; height: 300px; overflow: hidden; background: var(--background); font-family: var(--font-family-sans); }
  .cover svg { position: absolute; inset: 0; }
  .ground-glass { fill: var(--popover); }
  .ember { fill: var(--primary); }
  .ember-text { fill: var(--brand-text); }
  .mint { fill: var(--signal); }
  .muted { fill: var(--muted-foreground); }
  .edge { fill: none; stroke: var(--glass-border); stroke-width: 1; }
  .slab { rx: var(--radius-2xl); }
  .tile { rx: var(--radius-sm); }
  .pixel { rx: 3px; }
  .name { position: absolute; left: 48px; bottom: 44px; width: 440px; }
  .name h1 { margin: 0; font-size: 88px; line-height: 0.95; font-weight: 600; letter-spacing: -0.025em; color: var(--foreground); }
  .name p { margin: 16px 0 0; font-size: 14px; line-height: 20px; color: var(--muted-foreground); }
</style></head>
<body>
<div class="cover">
<svg viewBox="0 0 960 300" width="960" height="300" aria-hidden="true">
  <!--
    blocks: primary (ember-580) as a 216 x 300 slab bleeding off the top and bottom; popover glass as a
      176 x 204 panel with its glass-border edge; brand-text as a 96 x 96 tile; signal (mint) only as the pixels.
    arrangement: one tall ember slab with satellites, right of x = 480, like the Mark (apex over base, signal on top).
    pattern: a literal motif, the Mark's signal pixel (a 14-unit square, rx 3) as a grid at the space-6 (32px)
      pitch cut out of the ember slab, one pixel lit in mint: "the mint signal: live, focus" (tokens: signal).
    scales: pitch space-6 (32px), gap space-5 (24px), radii radius-2xl (slab, panel), radius-sm (tile), the Mark's rx 3.
  -->
  <rect class="ember slab" x="704" y="-24" width="216" height="348"/>
  <g class="ground-glass">
    ${[0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap((r) => [0, 1, 2, 3, 4, 5].map((c) => (r === 6 && c === 4 ? "" : `<rect class="pixel" x="${728 + c * 32}" y="${18 + r * 32}" width="14" height="14"/>`))).join("")}
  </g>
  <rect class="mint pixel" x="856" y="210" width="14" height="14"/>
  <rect class="ground-glass slab" x="504" y="48" width="176" height="204"/>
  <rect class="edge slab" x="504.5" y="48.5" width="175" height="203"/>
  <rect class="ember-text tile" x="544" y="96" width="96" height="96"/>
  <rect class="mint pixel" x="585" y="64" width="14" height="14"/>
</svg>
<div class="name"><h1>Ember Glass</h1><p>Warm charcoal, ember and a mint signal, frosted over the glow.</p></div>
</div>
</body>
</html>
`
}

// ---------------------------------------------------------------------------------------------------
// Writing it all
// ---------------------------------------------------------------------------------------------------

/**
 * The mark's file as two plain SVGs, one per theme, each colour a fill attribute: the file chooses its
 * colours with a <style> media query, which images on the page cannot use (and the asset store
 * strips). The geometry is untouched.
 * @param {string} mark
 * @returns {Record<"dark" | "light", string>}
 */
export function markFiles(mark) {
  const style = /<style>([\s\S]*?)<\/style>/.exec(mark)?.[1]
  if (!style) throw new Error("mark: no <style>")
  const media = /@media \(prefers-color-scheme:\s*light\)\s*\{([\s\S]*)\}\s*$/.exec(style)
  if (!media) throw new Error("mark: no light-scheme rules")
  const rules = (/** @type {string} */ css) => Object.fromEntries([...css.matchAll(/\.([\w-]+)\{fill:(#[0-9a-f]{3,8})\}/g)].map((m) => [m[1], m[2]]))
  const dark = rules(style.slice(0, media.index))
  const light = { ...dark, ...rules(media[1]) }
  /** @param {Record<string, string>} fills */
  const paint = (fills) =>
    mark.replace(/<style>[\s\S]*?<\/style>/, "").replace(/ class="([\w-]+)"/g, (_, c) => {
      if (!fills[c]) throw new Error(`mark: no fill for .${c}`)
      return ` fill="${fills[c]}"`
    })
  return { dark: paint(dark), light: paint(light) }
}

/** The release this commit is, if it is one, and the commit. */
function gitSource(/** @type {string | undefined} */ ref) {
  const git = (/** @type {string[]} */ ...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim()
  const sha = git("rev-parse", "--short=7", "HEAD")
  const date = git("log", "-1", "--format=%cI", "HEAD")
  const tag = git("tag", "--points-at", "HEAD").split("\n").find((t) => t.startsWith("@tanksterai/css@"))
  return { sha, date, ref: ref ?? (tag ? `v${tag.slice("@tanksterai/css@".length)}` : "HEAD") }
}

/**
 * Writes every file under <out>/project/, plus <out>/publish.json: the paths to publish, the index
 * keys the page needs (title, namespace, libraries, asset groups) and a digest of each file.
 * @param {{ out: string, ref?: string, storySource?: (file: string) => string | undefined, cache?: string }} options
 *   `storySource`: a stories file's source in the build (default: the checkout's; tests pass their own).
 *   `cache`: where entry files go: inside the repository, so Vite resolves "react" from its node_modules.
 */
export async function writeAll({ out, ref, storySource, cache = path.join(ROOT, "node_modules/.cache") }) {
  // Cleared before any check that can throw, so a failed run never leaves the previous build's files
  // for a sync to publish.
  rmSync(out, { recursive: true, force: true })
  // Written beside it and moved into place whole, so another run that clears --out meanwhile cannot take
  // files out of this one and leave a manifest that lists them.
  mkdirSync(path.dirname(out), { recursive: true })
  /** @type {string[]} */
  const made = []
  const temporary = (/** @type {string} */ prefix) => {
    const dir = mkdtempSync(prefix)
    made.push(dir)
    return dir
  }
  try {
    const work = temporary(`${out}.run-`)
    mkdirSync(cache, { recursive: true })
    const tmp = temporary(path.join(cache, "design-artifact-"))
    const publish = await writeFiles({ out: work, tmp, ref, storySource })
    rmSync(out, { recursive: true, force: true })
    renameSync(work, out)
    return publish
  } finally {
    for (const dir of made) rmSync(dir, { recursive: true, force: true })
  }
}

/** writeAll's work, in directories of its own. @param {{ out: string, tmp: string, ref?: string, storySource?: (file: string) => string | undefined }} options */
async function writeFiles({ out, tmp, ref, storySource }) {
  for (const p of ["packages/tokens/dist/tokens.json", "packages/css/dist/tankster.css", "packages/react/dist/index.js", "api/public-api.json"]) {
    if (!existsSync(path.join(ROOT, p))) throw new Error(`${p} is missing: run npm run build first`)
  }
  const api = readJson("api/public-api.json")
  const missing = FRAME_CLASSES.filter((c) => !api.classes.includes(c))
  if (missing.length) throw new Error(`the preview frame uses classes the stylesheet lacks: ${missing.join(", ")}`)
  const exported = Object.keys(api.components)
  const covered = FAMILIES.flatMap((f) => f.parts)
  const uncovered = exported.filter((e) => e !== "cn" && !covered.includes(e))
  if (uncovered.length) throw new Error(`exports without a card: ${uncovered.join(", ")} (add them to FAMILIES)`)
  // Computed once: what this build shows, and what it leaves out (printed and recorded in publish.json,
  // so a sync can tell an expected omission from an unexpected one).
  const { families: shown, omitted } = releasePlan(api, storySource)
  const note = omissionNote(omitted)
  if (note) console.warn(note)

  const version = readJson("packages/css/package.json").version
  const source = gitSource(ref)
  const project = path.join(out, "project")
  /** @type {Map<string, string>} */
  const files = new Map()
  const put = (/** @type {string} */ rel, /** @type {string | Buffer} */ content) => {
    const full = path.join(project, rel)
    mkdirSync(path.dirname(full), { recursive: true })
    writeFileSync(full, content)
    files.set(rel, createHash("sha256").update(content).digest("hex"))
  }

  put("tokens.json", `${JSON.stringify(tokensJson(source, shown), null, 2)}\n`)
  put("README.md", readme({ version, ref: source.ref, sha: source.sha }))

  for (const font of ["geist-latin-wght-normal.woff2", "geist-mono-latin-wght-normal.woff2"]) put(`fonts/${font}`, readFileSync(path.join(ROOT, "packages/css/dist/fonts", font)))
  for (const licence of ["LICENSE-Geist.txt", "LICENSE-GeistMono.txt"]) put(`licenses/${licence}`, readFileSync(path.join(ROOT, "packages/css/dist/fonts", licence)))

  const marks = markFiles(markFile(markSvg(read("packages/css/dist/recipes/tankster-building-blocks--marks.html")), JSON.parse(read("packages/tokens/dist/tokens.json"))))
  for (const [theme, svg] of Object.entries(marks)) put(`assets/Logos/tankster-mark-${theme}.svg`, svg)
  put(
    "assets/Logos/README.md",
    "# Logos\n\n- `tankster-mark-dark.svg`: the Tankster mark for dark grounds (`background` in the dark theme).\n- `tankster-mark-light.svg`: the same mark for light grounds.\n\nBoth are drawn from the `Mark` component and filled from the built tokens, with each theme's colours written as fill attributes. In a product, render `Mark` rather than these files. The Tankster AI logo itself, and the favicon, are in the logo kit (`@tanksterai/css/brand/*` and `@tanksterai/css/favicon.svg`).\n",
  )

  const libs = await reactLibraries(tmp)
  put("components/lib/react.js", inlineSafe(libs.react, "react"))
  put("components/lib/react-dom.js", inlineSafe(libs.reactDom, "react-dom"))

  const header = { format: 4, namespace: NAMESPACE, components: shown.map((f) => ({ name: f.name })) }
  const lib = await bundle(path.join(ROOT, "packages/react/dist/index.js"), { name: NAMESPACE })
  put("components/bundle.js", `/* @ds-bundle: ${JSON.stringify(header)} */\n${inlineSafe(lib, "bundle.js")}`)
  const css = read("packages/css/dist/tankster.css")
  if (/<\/style/i.test(css)) throw new Error("tankster.css contains </style")
  put("components/bundle.css", css)
  put("components/index.d.ts", declarations(shown))

  for (const family of shown) {
    put(`components/${family.name}/README.md`, familyReadme(family))
    const entry = path.join(tmp, `${family.name}.mjs`)
    writeFileSync(entry, entryFor(family))
    put(`components/${family.name}/preview.html`, previewDocument(family, await bundle(entry, { components: true })))
  }
  put("components/Cover/preview.html", cover())

  const publish = {
    title: TITLE,
    namespace: NAMESPACE,
    libraries: [
      { name: "react", version: readJson("node_modules/react/package.json").version, global: "React", file: "components/lib/react.js" },
      { name: "react-dom", version: readJson("node_modules/react-dom/package.json").version, global: "ReactDOM", file: "components/lib/react-dom.js" },
    ],
    groups: ["Logos"],
    assets: Object.fromEntries(
      Object.keys(marks).map((theme) => [`assets/Logos/tankster-mark-${theme}.svg`, { group: "Logos", name: `tankster-mark-${theme}.svg`, type: "image/svg+xml" }]),
    ),
    source: { repo: REPO, ref: source.ref, sha: source.sha, version },
    omitted,
    files: Object.fromEntries([...files].sort(([a], [b]) => a.localeCompare(b))),
  }
  const manifest = `${JSON.stringify(publish, null, 2)}\n`
  // The page keeps the manifest of its last sync, so the next one publishes only what changed.
  writeFileSync(path.join(project, "sync.json"), manifest)
  writeFileSync(path.join(out, "publish.json"), manifest)
  return publish
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const { values } = parseArgs({ options: { out: { type: "string" }, ref: { type: "string" }, help: { type: "boolean" } } })
  if (values.help) {
    console.log(`node scripts/design-artifact.mjs [--out <dir>] [--ref <name>]

Writes the ${TITLE} design system's files under <out>/project/ (default build/design-artifact) and
<out>/publish.json (what to publish: the paths, their sha256, the index keys and the asset to upload).

To sync the page: check out a release tag, npm ci, npm run build, npm run design-artifact, then
compare <out>/publish.json with the page's project/sync.json (the manifest of its last sync) and
publish to the page only what differs: changed and new files, null for removed ones, project/sync.json
itself, and the index (project/design-system.json) last, read again just before and changed only in
lastChange, libraries and assetGroups. sync.json says what the last sync meant to leave there: if that sync
stopped part-way, files it had already removed or not yet written differ from it. So list the page's live
files too, with their contents, and publish any the page lacks or holds with other contents than the build
(components/bundle.js above all), whatever sync.json says. Delete live files this release does not ship, those
in neither manifest included (an interrupted sync of another release can leave them); project/design-system.json,
project/sync.json and the uploads under assets/ are the page's own and stay.
Run one at a time for each --out: a run clears --out as it starts, so one that then fails leaves nothing
there, not even what another run had finished. Everything under assets/ that is not text is an upload, not a
file: upload a changed mark, record it in assetGroups.Logos, then delete the upload it replaces.
index.d.ts goes as text/plain. publish.json's omitted lists the families, parts and stories main has
that this build lacks, and the rules that name such a part (also printed): expected on a release older than main, and worth a look otherwise.`)
    process.exit(0)
  }
  const out = path.resolve(ROOT, values.out ?? "build/design-artifact")
  const result = await writeAll({ out, ref: values.ref })
  console.log(`wrote ${Object.keys(result.files).length} files for ${TITLE} (${result.source.ref}@${result.source.sha}) into ${path.relative(ROOT, out)}/project`)
}
