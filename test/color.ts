// Just enough colour science for the contrast contract: OKLCH -> sRGB, alpha compositing,
// CSS color-mix() in OKLab, and WCAG 2.2 contrast. No dependency, so the test reads exactly what
// the browser is told.

export type Rgb = [number, number, number] // gamma-encoded sRGB, 0..1
export type Oklch = { l: number; c: number; h: number; alpha: number }

export function parseOklch(value: string): Oklch {
  const m = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+%?))?\s*\)$/.exec(value.trim())
  if (!m) throw new Error(`not an oklch() colour: ${value}`)
  const alpha = m[4] === undefined ? 1 : m[4].endsWith("%") ? Number(m[4].slice(0, -1)) / 100 : Number(m[4])
  return { l: Number(m[1]), c: Number(m[2]), h: Number(m[3]), alpha }
}

/** OKLCH to gamma-encoded sRGB, and whether it was inside the sRGB gamut before clamping. */
export function toRgb({ l, c, h }: Oklch): { rgb: Rgb; inGamut: boolean } {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const lin = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ]
  const inGamut = lin.every((x) => x >= -1e-4 && x <= 1 + 1e-4)
  const encode = (x: number) => {
    const v = Math.min(1, Math.max(0, x))
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
  }
  return { rgb: [encode(lin[0]), encode(lin[1]), encode(lin[2])], inGamut }
}

/** `top` with opacity `alpha` composited over an opaque `bottom` (what the browser paints). */
export function over(top: Rgb, alpha: number, bottom: Rgb): Rgb {
  return [0, 1, 2].map((i) => top[i] * alpha + bottom[i] * (1 - alpha)) as Rgb
}

/**
 * CSS `color-mix(in oklab, a, b pct%)` for two opaque colours: `pct` of b, the rest of a, mixed
 * linearly in OKLab. The components use OKLab, not OKLCH, for every mix: OKLCH interpolates hue,
 * and an achromatic colour written with hue 0 (the light popover) drags a tint towards red.
 */
export function mixOklab(a: Oklch, b: Oklch, pctB: number): Oklch {
  const t = pctB / 100
  const lab = ({ l, c, h }: Oklch) => [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)]
  const [la, aa, ba] = lab(a)
  const [lb, ab, bb] = lab(b)
  const l = la + (lb - la) * t
  const x = aa + (ab - aa) * t
  const y = ba + (bb - ba) * t
  const h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
  return { l, c: Math.hypot(x, y), h, alpha: a.alpha + (b.alpha - a.alpha) * t }
}

function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

export function contrast(a: Rgb, b: Rgb): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

export type Vision = "normal" | "protanopia" | "deuteranopia" | "tritanopia"

// Colour-vision-deficiency simulation at full severity (Machado, Oliveira and Fernandes, 2009), applied
// to linear sRGB. It is a model, not a person: it says when two colours collapse for most people with
// a deficiency, and the charts never rely on colour alone anyway.
const CVD: Record<Exclude<Vision, "normal">, number[][]> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
}

/** A colour as OKLab [L, a, b], as seen by `vision`. */
export function oklabAs(color: Oklch, vision: Vision): [number, number, number] {
  const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  let lin = toRgb(color).rgb.map(decode)
  if (vision !== "normal") lin = CVD[vision].map((row) => clamp(row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]))
  const l = Math.cbrt(0.4122214708 * lin[0] + 0.5363325363 * lin[1] + 0.0514459929 * lin[2])
  const m = Math.cbrt(0.2119034982 * lin[0] + 0.6806995451 * lin[1] + 0.1073969566 * lin[2])
  const s = Math.cbrt(0.0883024619 * lin[0] + 0.2817188376 * lin[1] + 0.6299787005 * lin[2])
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

/** Euclidean distance in OKLab (about 0.02 is a just-noticeable difference, 0.1 is plainly different). */
export function deltaE(a: Oklch, b: Oklch, vision: Vision = "normal"): number {
  const pa = oklabAs(a, vision)
  const pb = oklabAs(b, vision)
  return Math.hypot(...pa.map((x, i) => x - pb[i]))
}
