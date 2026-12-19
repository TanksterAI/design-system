export interface Box {
  x: number
  y: number
  w: number
  h: number
  r: number
}
export interface BoltLibrary {
  version: number
  bolts: { main: number[][]; forks: { at: number; points: number[][] }[] }[]
}
export interface SparkOptions {
  /** The library from "@tanksterai/css/spark/bolts.json". */
  bolts: BoltLibrary
  /** Whether this visit sees the spark (default: always). */
  enabled?: () => boolean
  /** Least milliseconds between two drawn strikes (default 1200). */
  minGap?: number
  /** Told of every moment, drawn or not, so a product can count them. */
  announce?: (moment: { kind: string; drawn: boolean }) => void
}
export interface Spark {
  /** Run the strike from one box to another. `scale` shrinks it for small controls. */
  run(from: Box, to: Box, scale?: number, kind?: string): void
  /** A short charge across a control, for a pointer arriving on a primary action. */
  charge(el: Element): void
  /** Stretch and flare the sliding indicator inside a `[data-spark-scope]`. */
  stretch(scope: Element): void
  /** Watch every `[data-spark-scope]`: a change of the chosen option runs the strike and the stretch. */
  watch(root?: ParentNode): () => void
  boxOf(el: Element): Box
  asBox(value: unknown): Box | undefined
}
export function boxOf(el: Element): Box
export function asBox(value: unknown): Box | undefined
export function createSpark(options: SparkOptions): Spark
