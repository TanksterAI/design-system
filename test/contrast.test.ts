// The Ember Glass contrast contract (WCAG 2.2: 4.5:1 for text, 3:1 for control edges, focus rings
// and status graphics), checked on every surface each role is actually used on, read from the BUILT
// packages/tokens/dist/tokens.json. Glass is checked over the plain background AND over the brightest
// ambient glow behind it, so text never depends on what happens to be behind a panel.
import { readFileSync } from "node:fs"

import { describe, expect, test } from "vitest"

import { contrast, deltaE, mixOklab, over, parseOklch, toRgb, type Oklch, type Rgb, type Vision } from "./color"

const built = JSON.parse(readFileSync(new URL("../packages/tokens/dist/tokens.json", import.meta.url), "utf8")) as {
  themes: Record<"dark" | "light", Record<string, string>>
  tk: { themes: Record<"dark" | "light", Record<string, string>> }
}

const strip = (vars: Record<string, string>) => Object.fromEntries(Object.entries(vars).map(([k, v]) => [k.replace(/^--/, ""), v]))
const THEMES = { dark: strip(built.themes.dark), light: strip(built.themes.light) }

const TEXT = 4.5
const UI = 3
// Data visualisation: gridlines must show (1.5:1) and stay quieter than every series; neighbouring series
// must be this far apart in OKLab, for normal vision and for each simulated colour-vision deficiency.
const GRIDLINE = 1.5
const SERIES_DELTA = 0.06
const VISIONS: Vision[] = ["normal", "protanopia", "deuteranopia", "tritanopia"]
const SERIES = [1, 2, 3, 4, 5, 6].map((n) => `series-${n}`)
const RAMP = [1, 2, 3, 4, 5].map((n) => `ramp-${n}`)

function surfaces(t: Record<string, string>) {
  const c = (name: string): Oklch => {
    if (!(name in t)) throw new Error(`no --${name} role`)
    return parseOklch(t[name])
  }
  const rgb = (name: string): Rgb => toRgb(c(name)).rgb
  const bg = rgb("background")
  const glow = (name: string) => over(toRgb(c(name)).rgb, c(name).alpha, bg)
  const backdrops = [bg, glow("glow-1"), glow("glow-2")]
  const glass = backdrops.map((b) => over(rgb("glass"), c("glass").alpha, b))
  const inset = glass.map((g) => over(rgb("inset"), c("inset").alpha, g))
  const tint = (role: string, pct: number, base: Rgb[]) => base.map((b) => over(rgb(role), pct / 100, b))
  const mixed = (role: string, into: string, pctInto: number) => toRgb(mixOklab(c(role), c(into), pctInto)).rgb
  // A modal dialog: glass over the dialog's backdrop (the background at 70%), over anything on the
  // page, including the page's brightest text and its glows.
  const pageBehind = [...glass, ...backdrops, rgb("foreground"), rgb("primary"), rgb("popover")]
  const scrim = pageBehind.map((p) => over(bg, 0.7, p))
  const dialog = scrim.map((p) => over(rgb("glass"), c("glass").alpha, p))
  return { c, rgb, bg, backdrops, glass, inset, tint, mixed, scrim, dialog }
}

describe.each(Object.entries(THEMES))("%s theme", (_themeName, t) => {
  const s = surfaces(t)
  const textSurfaces: [string, Rgb[]][] = [
    ["background", [s.bg]],
    ["glass", s.glass],
    ["glass-inset", s.inset],
    ["popover", [s.rgb("popover")]],
    ["surface-raised", [s.rgb("surface-raised")]],
    ["dialog", s.dialog],
  ]
  const worst = (fg: Rgb, bgs: Rgb[]) => Math.min(...bgs.map((b) => contrast(fg, b)))

  test.each(["foreground", "muted-foreground", "brand-text", "signal", "success", "warning", "destructive"])(
    "%s is readable on every surface",
    (role) => {
      for (const [name, bgs] of textSurfaces) {
        expect(worst(s.rgb(role), bgs), `${role} on ${name}`).toBeGreaterThanOrEqual(TEXT)
      }
    },
  )

  // The surface tiers that exist today (background, popover, raised): text reads on each, each steps
  // apart from the one beneath, and a control edge and the divider still show on them.
  test("the surface tiers hold text and step apart", () => {
    for (const tier of ["background", "popover", "surface-raised"]) {
      expect(contrast(s.rgb("foreground"), s.rgb(tier)), `foreground on ${tier}`).toBeGreaterThanOrEqual(TEXT)
      expect(contrast(s.rgb("muted-foreground"), s.rgb(tier)), `muted-foreground on ${tier}`).toBeGreaterThanOrEqual(TEXT)
      expect(contrast(s.rgb("input"), s.rgb(tier)), `input edge on ${tier}`).toBeGreaterThanOrEqual(UI)
    }
    expect(contrast(s.rgb("popover"), s.rgb("surface-raised")), "raised is distinguishable from popover").toBeGreaterThan(1.02)
    // Popover sits directly on the background, so it must step apart from it too (measured: dark 1.0708,
    // light 1.0759; 1.05 leaves room for either theme to move a little and still show the step).
    expect(contrast(s.rgb("popover"), s.rgb("background")), "popover is distinguishable from background").toBeGreaterThan(1.05)
  })

  // Every status role as text on glass over a modal's backdrop (the page behind at 70%): the pairs the
  // dialog tests above assume, spelled out for each status role.
  test("status roles stay readable on a modal's glass over the brightest page content", () => {
    for (const role of ["brand-text", "success", "warning", "destructive", "signal"]) {
      expect(worst(s.rgb(role), s.dialog), `${role} on a dialog's glass`).toBeGreaterThanOrEqual(TEXT)
    }
  })

  test("text on filled and hover surfaces", () => {
    const pairs: [string, string][] = [
      ["primary-foreground", "primary"],
      ["primary-foreground", "primary-hover"],
      ["secondary-foreground", "secondary"],
      ["accent-foreground", "accent"],
      ["foreground", "muted"],
      ["muted-foreground", "muted"],
      // The solid danger button, at rest and hovered.
      ["destructive-foreground", "destructive"],
      ["destructive-foreground", "destructive-hover"],
      // Rows and controls lifted onto the raised surface.
      ["foreground", "surface-raised"],
      ["muted-foreground", "surface-raised"],
      // An empty state's icon tile: brand-text on muted. A nav link on hover: foreground on accent,
      // and the current link's brand-text icon there.
      ["brand-text", "muted"],
      ["foreground", "accent"],
      ["brand-text", "accent"],
    ]
    for (const [fg, bgRole] of pairs) {
      expect(contrast(s.rgb(fg), s.rgb(bgRole)), `${fg} on ${bgRole}`).toBeGreaterThanOrEqual(TEXT)
    }
  })

  // Every surface a tinted badge or button may sit on: the plain background, glass over the glows,
  // glass-inset and popover. Never the bare ambient glow: it only ever sits behind glass.
  const tintBases: [string, Rgb[]][] = [
    ["background", [s.bg]],
    ["glass", s.glass],
    ["glass-inset", s.inset],
    ["popover", [s.rgb("popover")]],
    ["surface-raised", [s.rgb("surface-raised")]],
  ]

  test("tinted badges, buttons, alerts, steps, outcomes and the orbit chip keep their text readable", () => {
    // Badges and the destructive button at rest: the role at 12% (color-mix … transparent 88%).
    // The destructive button on hover: 20% (transparent 80%). Steps: the current step's number in
    // brand-text on 12% primary, a done step's check in success on 12% success, a failed step's cross
    // in destructive on 12% destructive. Outcomes: the icon in its role on 12% of it (success,
    // destructive, warning), or muted-foreground on muted (neutral, under "filled surfaces" above).
    const tints: [string, string, number][] = [
      ["signal", "signal", 12],
      ["warning", "warning", 12],
      ["destructive", "destructive", 12],
      ["destructive", "destructive", 20],
      ["brand-text", "primary", 12],
      ["success", "success", 12],
      // The nav's current link: foreground label and brand-text icon on 12% primary. A selected
      // table row: foreground on 10% primary.
      ["foreground", "primary", 12],
      ["foreground", "primary", 10],
      // A table row on hover: its text on 4% foreground.
      ["foreground", "foreground", 4],
      ["muted-foreground", "foreground", 4],
    ]
    for (const [fg, role, pct] of tints) {
      for (const [name, bases] of tintBases) {
        expect(worst(s.rgb(fg), s.tint(role, pct, bases)), `${fg} text on ${role} at ${pct}% over ${name}`).toBeGreaterThanOrEqual(TEXT)
      }
    }
    // Alerts: 8% of the role mixed into popover in OKLab, with foreground text. The orbit chip: the
    // same opaque fill, with the role as its text.
    for (const role of ["signal", "success", "warning", "destructive"]) {
      expect(contrast(s.rgb("foreground"), s.mixed(role, "popover", 92)), `foreground on the ${role} alert`).toBeGreaterThanOrEqual(TEXT)
      expect(contrast(s.rgb(role), s.mixed(role, "popover", 92)), `${role} on its orbit chip`).toBeGreaterThanOrEqual(TEXT)
    }
  })

  // An approval's card and claims (Patterns/Approval): the risk chip in its header (a badge on the
  // card's glass-inset, or on glass in a history row), the cost and undo values in their tones, and the
  // AI check's state words on the glass beside the card. Each is said in words; these keep the words
  // readable on every surface the pattern puts them on.
  test("the risk chip, the card's toned facts and the AI check's states keep their words readable", () => {
    const approvalSurfaces: [string, Rgb[]][] = [
      ["glass", s.glass],
      ["glass-inset", s.inset],
      ["popover", [s.rgb("popover")]],
    ]
    // RiskChip: low is the outline badge (muted-foreground, no fill); medium and high are the warning and
    // destructive badges (the role at 12%).
    const chips: [string, string, string | null][] = [
      ["low", "muted-foreground", null],
      ["medium", "warning", "warning"],
      ["high", "destructive", "destructive"],
    ]
    for (const [risk, fg, fill] of chips) {
      for (const [name, bases] of approvalSurfaces) {
        const behind = fill ? s.tint(fill, 12, bases) : bases
        expect(worst(s.rgb(fg), behind), `the ${risk} risk chip over ${name}`).toBeGreaterThanOrEqual(TEXT)
      }
    }
    // ActionFact values (success "Free", danger "Costs money", warning "Not known") on the card's
    // glass-inset; AiCheck's state words (success, warning, destructive, muted-foreground when
    // unavailable) on glass.
    for (const role of ["success", "destructive", "warning"]) {
      expect(worst(s.rgb(role), s.inset), `${role} fact on the action card`).toBeGreaterThanOrEqual(TEXT)
    }
    for (const role of ["success", "warning", "destructive", "muted-foreground"]) {
      expect(worst(s.rgb(role), s.glass), `the AI check's ${role} state on glass`).toBeGreaterThanOrEqual(TEXT)
    }
    // (The AI check's dot repeats its state in the same role on the same glass, so the 4.5:1 above covers
    // its 3:1 as a status graphic.)
  })

  // SiteNav's sheet menu: the description under the current link sits on its accent fill.
  test("muted words on the accent fill reach 4.5:1", () => {
    expect(contrast(s.rgb("muted-foreground"), s.rgb("accent")), "muted-foreground on accent").toBeGreaterThanOrEqual(TEXT)
  })

  test("control edges, the on track, focus rings, meters, status dots and outcome rings reach 3:1", () => {
    const ui = ["input", "primary", "ring", "signal", "success", "warning", "destructive", "muted-foreground"]
    const uiSurfaces: [string, Rgb[]][] = [
      ["background", [s.bg]],
      ["glass", s.glass],
      ["glass-inset", s.inset],
      ["surface-raised", [s.rgb("surface-raised")]],
      ["dialog", s.dialog],
    ]
    for (const role of ui) {
      for (const [name, bgs] of uiSurfaces) {
        expect(worst(s.rgb(role), bgs), `${role} against ${name}`).toBeGreaterThanOrEqual(UI)
      }
    }
    // A work token is a popover-filled button inside a floor cell (glass-inset on glass): its resting
    // edge (input) and its held, working, hover and pressed edges (warning, signal, ring) must show
    // against both the token's own fill and the cell around it.
    for (const role of ["input", "warning", "signal", "ring"]) {
      expect(contrast(s.rgb(role), s.rgb("popover")), `work token ${role} edge on its popover fill`).toBeGreaterThanOrEqual(UI)
      expect(worst(s.rgb(role), s.inset), `work token ${role} edge on the floor cell`).toBeGreaterThanOrEqual(UI)
    }
    // UncertaintyMeter's segments (success and warning fills, muted-foreground dashed outlines) sit on the
    // action card's glass-inset and on glass: the roles above reach 3:1 on both, which covers them; its
    // words are foreground.
    // A meter's fill against its track, in every tone.
    for (const tone of ["primary", "signal", "warning", "destructive"]) {
      expect(contrast(s.rgb(tone), s.rgb("muted")), `${tone} meter fill on its track`).toBeGreaterThanOrEqual(UI)
    }
  })

  // Data visualisation (Patterns/Chart). A chart sits on glass-inset, glass, a popover or the plain
  // background, never on the bare glow.
  describe("data visualisation", () => {
    const chartSurfaces: [string, Rgb[]][] = [
      ["background", [s.bg]],
      ["glass", s.glass],
      ["glass-inset", s.inset],
      ["popover", [s.rgb("popover")]],
    ]

    test("every series, ramp step and diverging end reaches 3:1 as a graphic", () => {
      for (const role of [...SERIES, ...RAMP, "diverge-low", "diverge-high"]) {
        for (const [name, bgs] of chartSurfaces) {
          expect(worst(s.rgb(role), bgs), `${role} against ${name}`).toBeGreaterThanOrEqual(UI)
        }
      }
    })

    test("a series' direct label, in its own colour, reaches 4.5:1", () => {
      for (const role of SERIES) {
        for (const [name, bgs] of chartSurfaces) {
          expect(worst(s.rgb(role), bgs), `${role} label on ${name}`).toBeGreaterThanOrEqual(TEXT)
        }
      }
      // Axis labels and the summary are foreground and muted-foreground, held at 4.5:1 above.
    })

    test("the gridline shows at 1.5:1 and stays quieter than every series", () => {
      for (const [name, bgs] of chartSurfaces) {
        const grid = worst(s.rgb("gridline"), bgs)
        expect(grid, `gridline on ${name}`).toBeGreaterThanOrEqual(GRIDLINE)
        for (const role of [...SERIES, ...RAMP]) {
          expect(grid, `gridline on ${name} must be quieter than ${role}`).toBeLessThan(worst(s.rgb(role), bgs))
        }
      }
    })

    test("neighbouring series are told apart by hue, not only by contrast, for every kind of vision", () => {
      for (let i = 0; i < SERIES.length - 1; i++) {
        for (const vision of VISIONS) {
          expect(deltaE(s.c(SERIES[i]), s.c(SERIES[i + 1]), vision), `${SERIES[i]} and ${SERIES[i + 1]}, ${vision}`).toBeGreaterThanOrEqual(SERIES_DELTA)
        }
      }
    })

    test("the sequential ramp steps apart evenly and always strengthens against the surface", () => {
      for (let i = 0; i < RAMP.length - 1; i++) {
        for (const vision of VISIONS) {
          expect(deltaE(s.c(RAMP[i]), s.c(RAMP[i + 1]), vision), `${RAMP[i]} and ${RAMP[i + 1]}, ${vision}`).toBeGreaterThanOrEqual(SERIES_DELTA)
        }
        expect(worst(s.rgb(RAMP[i + 1]), s.inset), `${RAMP[i + 1]} is stronger than ${RAMP[i]} on glass-inset`).toBeGreaterThan(worst(s.rgb(RAMP[i]), s.inset))
      }
    })

    test("the diverging ends stay far apart for every kind of vision", () => {
      for (const vision of VISIONS) {
        expect(deltaE(s.c("diverge-low"), s.c("diverge-high"), vision), `diverging ends, ${vision}`).toBeGreaterThanOrEqual(0.15)
      }
    })
  })

  test("the opaque divider is visible but stays decorative", () => {
    // `line` separates content; it is never a control edge (that is `input`, at 3:1), so it only has to
    // be distinguishable from the surfaces it divides.
    for (const bgRole of ["background", "popover", "surface-raised"]) {
      const ratio = contrast(s.rgb("line"), s.rgb(bgRole))
      expect(ratio, `line on ${bgRole}`).toBeGreaterThanOrEqual(1.2)
      expect(ratio, `line on ${bgRole} must stay quieter than a control edge`).toBeLessThan(contrast(s.rgb("input"), s.rgb(bgRole)))
    }
  })

  test("every token is an OKLCH colour inside the sRGB gamut", () => {
    for (const [name, value] of Object.entries(t)) {
      expect(value.startsWith("oklch("), `--${name} must be oklch(), got ${value}`).toBe(true)
      expect(toRgb(parseOklch(value)).inGamut, `--${name} ${value}`).toBe(true)
    }
  })

  // The glass scale (theme.css): text on each level over the brightest glow. The surface and popover
  // levels share the glass fill; the modal level is --glass-modal over whatever the scrim lets
  // through (the background at 70% over anything on the page, as for a dialog), or over the glows with no
  // scrim. A recessed glass-inset row sits on each of them.
  describe("the glass scale", () => {
    const modal = [...s.backdrops, ...s.scrim].map((b) => over(s.rgb("glass-modal"), s.c("glass-modal").alpha, b))
    const modalInset = modal.map((m) => over(s.rgb("inset"), s.c("inset").alpha, m))
    const levels: [string, Rgb[]][] = [
      ["surface", s.glass],
      ["popover", s.glass],
      ["modal", modal],
      ["glass-inset on surface and popover", s.inset],
      ["glass-inset on modal", modalInset],
    ]

    test.each(["foreground", "muted-foreground", "brand-text", "signal", "success", "warning", "destructive"])(
      "%s is readable on every level",
      (role) => {
        for (const [name, bgs] of levels) {
          expect(worst(s.rgb(role), bgs), `${role} on ${name}`).toBeGreaterThanOrEqual(TEXT)
        }
      },
    )

    test("the modal fill is the popover, nearly opaque", () => {
      // So the opaque fallback changes how much shows through, never the colour.
      const { alpha, ...fill } = s.c("glass-modal")
      const { alpha: opaque, ...popover } = s.c("popover")
      expect(fill).toEqual(popover)
      expect(opaque).toBe(1)
      expect(alpha).toBeGreaterThan(s.c("glass").alpha)
      expect(alpha).toBeLessThan(1)
    })

    test("the fallbacks the levels turn to are readable too", () => {
      // Reduced transparency, more contrast and no backdrop-filter all turn a level into --popover.
      for (const role of ["foreground", "muted-foreground", "brand-text"]) {
        expect(contrast(s.rgb(role), s.rgb("popover")), `${role} on the popover fallback`).toBeGreaterThanOrEqual(TEXT)
      }
      // More contrast swaps the edge to --input, which holds 3:1 on the fallback.
      expect(contrast(s.rgb("input"), s.rgb("popover")), "the more-contrast edge").toBeGreaterThanOrEqual(UI)
    })
  })
})

// The one exemption from the contract, WCAG 1.4.3's own: an inactive control (disabled, or
// aria-disabled="true", which assistive technology announces as unavailable) may fade below it. So the
// stylesheet may fade a control only in an inactive state: a busy form's buttons fade only once the
// page's script has made them aria-disabled. A fade on an active control is a failing test.
test("the stylesheet's own rules fade a control only while it is inactive", () => {
  const css = readFileSync(new URL("../packages/css/dist/tankster.css", import.meta.url), "utf8")
  const start = css.indexOf("@layer base{")
  expect(start, "@layer base").toBeGreaterThanOrEqual(0)
  let depth = 0
  let end = start
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    depth += css[i] === "{" ? 1 : css[i] === "}" ? -1 : 0
    if (depth === 0) {
      end = i
      break
    }
  }
  const base = css.slice(css.indexOf("{", start) + 1, end)
  const fades = Array.from(base.matchAll(/(?<=^|[{}])([^{}@]+)\{([^{}]*\bopacity:([\d.]+)[^{}]*)\}/g))
    .filter(([, , , value]) => Number(value) < 1)
    .map(([, selector]) => selector)
  expect(fades.length, "the busy form's fade is in the base layer").toBeGreaterThan(0)
  for (const selector of fades) {
    expect(selector, "a faded control must be inactive").toMatch(/:is\(:disabled,\[aria-disabled=(?:"true"|true)\]\)$/)
  }
  expect(fades.some((s) => s.startsWith("form[aria-busy=")), fades.join("\n")).toBe(true)
})

test("both themes define the same roles", () => {
  expect(Object.keys(THEMES.light).sort()).toEqual(Object.keys(THEMES.dark).sort())
})

test("the --tk-* aliases hold the same colours as the roles they stand for", () => {
  for (const theme of ["dark", "light"] as const) {
    const tk = built.tk.themes[theme]
    expect(tk["--tk-accent"], "--tk-accent is the ember primary, not the neutral accent").toBe(built.themes[theme]["--primary"])
    expect(tk["--tk-bg"]).toBe(built.themes[theme]["--background"])
    expect(tk["--tk-on-danger"]).toBe(built.themes[theme]["--destructive-foreground"])
    for (const value of Object.values(tk)) expect(Object.values(built.themes[theme])).toContain(value)
  }
})
