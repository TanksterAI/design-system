import * as React from "react"

import { cn } from "../../lib/utils.ts"
import { statusDotVariants } from "./status-indicator.tsx"

/** The label every AI check carries, whatever it says: its words are commentary, never the facts. */
const AI_CHECK_LABEL = "AI check: verify against the facts above"

const STATES = {
  match: { dot: "success", text: "text-success", words: "Matches the facts" },
  partial: { dot: "warning", text: "text-warning", words: "Partly matches the facts" },
  mismatch: { dot: "danger", text: "text-destructive", words: "Does not match the facts" },
  unavailable: { dot: "idle", text: "text-muted-foreground", words: "AI check unavailable" },
} as const

/**
 * An AI's reading of an approval, shown under the ActionCard and labelled, always, "AI check: verify
 * against the facts above": it can add warnings, never replace the facts. The state is said in words
 * with a dot that repeats it: `match` (success), `partial` (warning), `mismatch` (danger) or
 * `unavailable` (neutral: the card stands alone). On a `mismatch`, the page also puts a destructive
 * Alert above the actions. Children are the AI's own words (a summary, a list of concerns), shown only
 * as text. `stateLabel` replaces the state's default words.
 */
function AiCheck({
  className,
  state,
  stateLabel,
  children,
  ...props
}: React.ComponentProps<"figure"> & {
  state: "match" | "partial" | "mismatch" | "unavailable"
  stateLabel?: React.ReactNode
}) {
  const s = STATES[state]
  return (
    <figure
      data-slot="ai-check"
      data-state={state}
      className={cn("m-0 flex flex-col gap-2 rounded-xl border border-dashed border-input px-4 py-3 data-[state=mismatch]:border-destructive", className)}
      {...props}
    >
      <figcaption className="m-0 font-mono text-xs tracking-widest text-muted-foreground uppercase">{AI_CHECK_LABEL}</figcaption>
      <p className="m-0 flex items-center gap-2 text-sm font-semibold">
        <span aria-hidden="true" className={statusDotVariants({ tone: s.dot })} />
        <span className={s.text}>{stateLabel ?? s.words}</span>
      </p>
      {children ? <div className="flex flex-col gap-2 text-sm [overflow-wrap:anywhere]">{children}</div> : null}
    </figure>
  )
}

export { AiCheck, AI_CHECK_LABEL }
