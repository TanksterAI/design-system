import * as React from "react"

import { cn } from "../../lib/utils.ts"

const WIDTH = 100
const HEIGHT = 32
const PAD = 2

/** The polyline's points for `values`, scaled into the box (exported for its tests). */
function sparklinePoints(values: readonly number[]): string {
  const finite = values.filter((v) => Number.isFinite(v))
  if (finite.length === 0) return ""
  const min = Math.min(...finite)
  const max = Math.max(...finite)
  const span = max - min || 1
  const step = finite.length > 1 ? WIDTH / (finite.length - 1) : 0
  return finite
    .map((v, i) => {
      const x = finite.length > 1 ? i * step : WIDTH / 2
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
}: Omit<React.ComponentProps<"svg">, "values" | "children"> & {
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
        "group/sparkline block h-8 w-full overflow-visible",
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
            pathLength={1}
          className="animate-draw [stroke-dasharray:1]"
        />
      ) : null}
    </svg>
  )
}

export { Sparkline, sparklinePoints }
