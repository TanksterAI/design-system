import * as React from "react"

import { cn } from "../../lib/utils.ts"

/** The label every meter carries: it says how much of the request is understood, not how safe it is. */
const UNCERTAINTY_LABEL = "What is known about this request"

// How many of the three segments are filled, and in which role. An unknown is hollow and dashed: it is
// never green and never red, so it cannot be mistaken for safe or for high risk. The segments repeat the
// words beside them, so they are decoration (`aria-hidden`).
const LEVELS = {
  known: { words: "Known", filled: 3, fill: "bg-success border-success" },
  partial: { words: "Partly known", filled: 2, fill: "bg-warning border-warning" },
  unknown: { words: "Not known", filled: 0, fill: "" },
} as const

/**
 * How much of a request is understood, said in words ("Known", "Partly known", "Not known") with a
 * three-segment bar that repeats them. Only a deterministic reading of the request reaches `known`; an
 * AI's reading can reach `partial` at most. Children are what is not known (a list of the fields or
 * effects nobody could explain), shown under "Not told by the request:" so an unknown names its gaps.
 * Not a risk: it sits beside the `RiskChip`, and an unknown is never shown as safe.
 */
function UncertaintyMeter({
  className,
  level,
  children,
  ...props
}: Omit<React.ComponentProps<"figure">, "style"> & {
  level: "known" | "partial" | "unknown"
}) {
  const l = LEVELS[level]
  return (
    <figure data-slot="uncertainty-meter" data-level={level} className={cn("m-0 flex flex-col gap-2", className)} {...props}>
      <figcaption className="m-0 font-mono text-xs tracking-widest text-muted-foreground uppercase">{UNCERTAINTY_LABEL}</figcaption>
      <p className="m-0 flex items-center gap-2 text-sm font-semibold">
        <span aria-hidden="true" className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={cn("h-2 w-6 rounded-full border", i < l.filled ? l.fill : "border-dashed border-muted-foreground bg-transparent")}
            />
          ))}
        </span>
        <span>{l.words}</span>
      </p>
      {children ? (
        <div className="flex flex-col gap-1 text-sm [overflow-wrap:anywhere]">
          <p className="m-0 text-muted-foreground">Not told by the request:</p>
          {children}
        </div>
      ) : null}
    </figure>
  )
}

export { UncertaintyMeter, UNCERTAINTY_LABEL }
