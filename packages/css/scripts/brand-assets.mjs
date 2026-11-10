// The page assets that come from the design system's own sources, so nothing here is drawn or
// coloured twice:
//   faviconSvg()   dist/favicon.svg: the Tankster mark exactly as the Mark component renders it
//                  (components/tankster/mark.tsx is its one source), filled from the built tokens and
//                  following the system theme. The mark is provisional until the Tankster AI logo is
//                  final; replacing it in mark.tsx replaces the favicon on the next release.
//   themeColors()  the background role in both themes, as sRGB hex, for <meta name="theme-color">
//                  (the browser's own toolbar, which is not CSS and may not understand oklch()).

/** The first `<svg data-slot="mark">` in some server markup, or undefined. */
export function markSvg(html) {
  return /<svg\b[^>]*\bdata-slot="mark"[^>]*>[\s\S]*?<\/svg>/.exec(html)?.[0]
}

/**
 * dist/favicon.svg from the Mark's markup and the built tokens.json. Every shape keeps its geometry;
 * its fill is the role its first plain `fill-<role>` class names. Fails closed on a shape with no such
 * class, a role the tokens do not have, or anything that would load from elsewhere.
 */
export function faviconSvg(mark, tokens) {
  if (!mark) throw new Error("favicon: no <svg data-slot=\"mark\"> in the rendered stories")
  const viewBox = /\bviewBox="([^"]+)"/.exec(mark)?.[1]
  if (!viewBox) throw new Error("favicon: the mark has no viewBox")
  const roles = []
  const shapes = []
  for (const [, tag, attrs] of mark.matchAll(/<(path|rect|circle|ellipse|polygon)\b([^>]*?)\/?>/g)) {
    const role = /\bclass="([^"]*)"/.exec(attrs)?.[1].split(/\s+/).find((c) => /^fill-[a-z-]+$/.test(c))?.slice(5)
    if (!role) throw new Error(`favicon: a <${tag}> in the mark has no fill-<role> class`)
    for (const theme of ["dark", "light"]) {
      if (!tokens.themes[theme][`--${role}`]) throw new Error(`favicon: the ${theme} tokens have no --${role}`)
    }
    if (!roles.includes(role)) roles.push(role)
    const geometry = [...attrs.matchAll(/\b(d|x|y|width|height|rx|ry|cx|cy|r|points)="([^"]*)"/g)].map(([, k, v]) => `${k}="${v}"`).join(" ")
    shapes.push(`<${tag} class="${role}" ${geometry}/>`)
  }
  if (!shapes.length) throw new Error("favicon: the mark has no shapes")
  const rules = (theme) => roles.map((role) => `.${role}{fill:${tokens.themes[theme][`--${role}`]}}`).join("")
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><style>${rules("dark")}@media (prefers-color-scheme:light){${rules("light")}}</style>${shapes.join("")}</svg>\n`
  if (/url\(|href=|<script|@import/i.test(svg)) throw new Error("favicon: it would load or run something")
  return svg
}

/** An `oklch(L C h)` or `oklch(L C h / a)` token as sRGB hex (alpha dropped, clamped to the gamut). */
export function oklchToHex(value) {
  const m = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*[\d.]+\s*)?\)$/.exec(value)
  if (!m) throw new Error(`not an oklch() colour: ${value}`)
  const [L, C, h] = m.slice(1).map(Number)
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear = [
    4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
  ]
  const encode = (x) => {
    const c = Math.min(1, Math.max(0, x))
    return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055) * 255)
  }
  return `#${linear.map((x) => encode(x).toString(16).padStart(2, "0")).join("")}`
}

/** The page background in each theme, for <meta name="theme-color">. */
export function themeColors(tokens) {
  return { dark: oklchToHex(tokens.themes.dark["--background"]), light: oklchToHex(tokens.themes.light["--background"]) }
}
