import * as React from "react"

import { cn } from "../../lib/utils.ts"

const WIDTH = 100
const HEIGHT = 32
const PAD = 2

/**
 * The polyline's points for `values`, scaled into the box (exported for its tests). Values that are
 * not finite are left out and the line closes up over them: mark a missing day in the label. One
 * value draws a level line.
 */
function sparklinePoints(values: readonly number[]): string {
  const finite = values.filter((v) => Number.isFinite(v))
  if (finite.length === 0) return ""
  if (finite.length === 1) return `0,${HEIGHT / 2} ${WIDTH},${HEIGHT / 2}`
  let min = finite[0]!
  let max = finite[0]!
  for (const v of finite) {
    if (v < min) min = v
    if (v > max) max = v
  }
  const span = max - min || 1
  const step = WIDTH / (finite.length - 1)
  return finite
    .map((v, i) => {
      const x = i * step
      const y = max === min ? HEIGHT / 2 : PAD + (1 - (v - min) / span) * (HEIGHT - 2 * PAD)
      return `${Math.round(x * 100) / 100},${Math.round(y * 100) / 100}`
    })
    .join(" ")
}

/**
 * A small trend line, drawn on the server as SVG attributes (no style attribute, no script). It is an
 * image: `label` says what it shows in words, including the numbers that matter ("Views a day, last
 * 14 days: 120 rising to 840"), since nobody can read a line aloud. Put the exact figures in a table
 * where they matter. The line is drawn in once; the reduced-motion rule stops that.
 */
function Sparkline({
  className,
  values,
  label,
  tone = "primary",
  ...props
}: Omit<React.ComponentProps<"svg">, "values" | "children" | "style"> & {
  values: readonly number[]
  label: string
  tone?: "primary" | "success" | "warning" | "destructive"
}) {
  const points = sparklinePoints(values)
  return (
    <svg
      data-slot="sparkline"
      data-tone={tone}
      role="img"
      aria-label={label}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      focusable="false"
      className={cn(
        // Revealed left to right once, by a clip on the whole image: a dashed stroke would break
        // under non-scaling-stroke in Chromium.
        "group/sparkline block h-8 w-full animate-draw overflow-visible",
        "data-[tone=primary]:stroke-primary data-[tone=success]:stroke-success data-[tone=warning]:stroke-warning data-[tone=destructive]:stroke-destructive",
        className,
      )}
      {...props}
    >
      {points ? (
        <polyline
            data-slot="sparkline-line"
            points={points}
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
      ) : null}
    </svg>
  )
}

export { Sparkline, sparklinePoints }
