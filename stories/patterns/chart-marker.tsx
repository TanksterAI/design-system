import { SERIES_ENCODINGS } from "./chart-encodings"

// Literal class names: Tailwind finds classes by scanning for whole strings, so they are never built up
// from a template.
const FILL = ["fill-series-1", "fill-series-2", "fill-series-3", "fill-series-4", "fill-series-5", "fill-series-6"]
const STROKE = ["stroke-series-1", "stroke-series-2", "stroke-series-3", "stroke-series-4", "stroke-series-5", "stroke-series-6"]

/** The marker of series 1 to 6, in its series colour. Each shape is distinct, so colour is never the only code. */
export function SeriesMarker({ series, cx, cy }: { series: number; cx: number; cy: number }) {
  const { marker } = SERIES_ENCODINGS[series - 1]
  const fill = FILL[series - 1]
  const stroke = STROKE[series - 1]
  switch (marker) {
    case "circle":
      return <circle cx={cx} cy={cy} r={3.5} className={fill} />
    case "square":
      return <rect x={cx - 3.2} y={cy - 3.2} width={6.4} height={6.4} className={fill} />
    case "diamond":
      return <rect x={cx - 3} y={cy - 3} width={6} height={6} transform={`rotate(45 ${cx} ${cy})`} className={fill} />
    case "triangle":
      return <polygon points={`${cx},${cy - 4} ${cx + 4},${cy + 3} ${cx - 4},${cy + 3}`} className={fill} />
    case "cross":
      return (
        <path
          d={`M${cx - 3.5} ${cy - 3.5}L${cx + 3.5} ${cy + 3.5}M${cx + 3.5} ${cy - 3.5}L${cx - 3.5} ${cy + 3.5}`}
          className={stroke}
          strokeWidth={2}
          fill="none"
        />
      )
    case "ring":
      return <circle cx={cx} cy={cy} r={3} className={stroke} strokeWidth={2} fill="none" />
  }
}
