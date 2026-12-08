import * as React from "react"

import { cn } from "../../lib/utils.ts"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible.tsx"

/**
 * A claim and where it came from: the claim is the control, and opening it shows the request field it
 * cites and that field's value, taken by the product from the request itself, never from the claim's
 * author. On the native `<details>`, so it opens without JavaScript. Use it for each claim of an AI
 * check; a claim that cites nothing real is not shown at all (the product drops it). `field` is the
 * path (`body.shape`), `value` what the request holds there.
 */
function Evidence({
  className,
  claim,
  field,
  value,
  ...props
}: Omit<React.ComponentProps<"details">, "open" | "children" | "style"> & {
  /** Open when the page loads. */
  defaultOpen?: boolean
  /** The claim: one plain line. */
  claim: React.ReactNode
  /** The request field it cites. */
  field: React.ReactNode
  /** What the request holds there. */
  value: React.ReactNode
}) {
  return (
    <Collapsible data-slot="evidence" className={cn("text-sm", className)} {...props}>
      <CollapsibleTrigger className="font-normal [overflow-wrap:anywhere]">{claim}</CollapsibleTrigger>
      <CollapsibleContent className="gap-1 ps-6 text-muted-foreground [overflow-wrap:anywhere]">
        <p className="m-0">
          From the request: <code className="font-mono text-[0.9em] text-foreground">{field}</code> ={" "}
          <code className="font-mono text-[0.9em] text-foreground">{value}</code>
        </p>
      </CollapsibleContent>
    </Collapsible>
  )
}

export { Evidence }
