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
