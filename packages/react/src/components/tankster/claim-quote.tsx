import * as React from "react"

import { cn } from "../../lib/utils.ts"

/**
 * Words someone said, quoted and attributed, never presented as a fact: the agent's reason for an
 * approval ("Claude says why"), its answer to the owner's question, or the owner's question itself.
 * A quieter surface than the ActionCard (no fill, a rule at the start), the words in the voice font
 * (`font-voice`, italic) inside quotation marks, and a visible label that says whose claim it is.
 * `source` names who said it (the client or session). `empty` is for when nothing was said: the
 * children then say so ("Claude gave no reason"), without quotation marks, as one short sentence of
 * inline text (it sits in a `p`). Plain text only, empty or not: block content such as `RichText` does
 * not fit between the quotation marks.
 */
function ClaimQuote({
  className,
  label,
  source,
  empty = false,
  children,
  ...props
}: React.ComponentProps<"figure"> & {
  /** Says this is a claim, and whose: "Claude says why". */
  label: React.ReactNode
  /** Who said it: "Claude Code, session 3f2a". */
  source?: React.ReactNode
  /** Nothing was said: the children say so, without quotation marks. */
  empty?: boolean
}) {
  return (
    <figure data-slot="claim-quote" data-empty={empty ? "true" : undefined} className={cn("m-0 flex flex-col gap-1.5 border-s-2 border-input ps-4", className)} {...props}>
      <figcaption className="m-0 font-mono text-xs tracking-widest text-muted-foreground uppercase">{label}</figcaption>
      {empty ? (
        <p className="m-0 text-sm text-muted-foreground">{children}</p>
      ) : (
        <blockquote className="m-0 font-voice text-sm italic [overflow-wrap:anywhere]">
          {/* One text node when the words are plain text, so the recipe reads as the words do. */}
          {typeof children === "string" ? `“${children}”` : <>{"“"}{children}{"”"}</>}
        </blockquote>
      )}
      {source ? <p className="m-0 text-xs text-muted-foreground [overflow-wrap:anywhere]">{source}</p> : null}
    </figure>
  )
}

export { ClaimQuote }
