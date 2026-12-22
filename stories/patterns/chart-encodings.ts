// The non-colour encoding of each data-visualisation series: its marker and its line dash. Colour is a
// fourth channel, never the only one. Plain data with no imports, so the unit tests can read it.
export type MarkerShape = "circle" | "square" | "diamond" | "triangle" | "cross" | "ring"

export interface SeriesEncoding {
  /** The series number: series-1 … series-6. */
  n: number
  /** What the series looks like in words, for the swatches and the story's notes. */
  label: string
  marker: MarkerShape
  /** A stroke-dasharray, or null for a solid line. */
  dash: string | null
}

export const SERIES_ENCODINGS: readonly SeriesEncoding[] = [
  { n: 1, label: "solid line, circle", marker: "circle", dash: null },
  { n: 2, label: "dashed line, square", marker: "square", dash: "7 4" },
  { n: 3, label: "dotted line, diamond", marker: "diamond", dash: "1 5" },
  { n: 4, label: "dash-dot line, triangle", marker: "triangle", dash: "9 3 1 3" },
  { n: 5, label: "long-dash line, cross", marker: "cross", dash: "14 4" },
  { n: 6, label: "short-dash line, ring", marker: "ring", dash: "4 4" },
]
