import { SERIES_ENCODINGS } from "./chart-encodings"

/** The marker of series 1 to 6, in its series colour. Each shape is distinct, so colour is never the only code. */
export function SeriesMarker({ series, cx, cy }: { series: number; cx: number; cy: number }) {
  const { marker } = SERIES_ENCODINGS[series - 1]
  const fill = `fill-series-${series}`
  const stroke = `stroke-series-${series}`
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
