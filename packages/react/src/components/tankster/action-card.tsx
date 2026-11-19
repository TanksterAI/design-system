import * as React from "react"

import { cn } from "../../lib/utils.ts"

/**
 * What an approval will do, in words, before anything else on the page (rule 15): the server and the
 * risk in a header, the title (verb first: "Stop the server oci-runner-1") as the page's heading, and
 * the facts the owner decides on (Effect, Undo, Cost, Asked by). The product builds the card from the
 * request itself, deterministically: it is the authority, and the agent's reason and any AI's words
 * come after it, labelled as claims (ClaimQuote, AiCheck). Raw requests, JSON and IDs never appear
 * here: they go in the collapsed request details (Collapsible with a CodeBlock).
 * Give the section `aria-labelledby` with the title's id.
 */
function ActionCard({ className, ...props }: React.ComponentProps<"section">) {
  return <section data-slot="action-card" className={cn("glass-inset flex flex-col gap-4 rounded-xl px-4 py-4", className)} {...props} />
}

/** The card's top line: the server's name, the RiskChip and the time left. */
function ActionCardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="action-card-header" className={cn("flex flex-wrap items-center gap-2 text-xs text-muted-foreground", className)} {...props} />
}

/** The action, verb first, in sentence case. The page's main heading when the card is the screen (`level={1}`). */
function ActionCardTitle({
  className,
  level = 2,
  ...props
}: React.ComponentProps<"h2"> & {
  /** The heading level: 1 when the card is the page's main heading. */
  level?: 1 | 2 | 3
}) {
  const Heading = `h${level}` as "h1" | "h2" | "h3"
  return <Heading data-slot="action-card-title" className={cn("m-0 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere]", className)} {...props} />
}

/** The facts, as a description list: one ActionFact each. */
function ActionFacts({ className, ...props }: React.ComponentProps<"dl">) {
  return <dl data-slot="action-facts" className={cn("m-0 flex flex-col gap-2.5", className)} {...props} />
}

/**
 * One fact: a label and its value. `tone` colours the value and is for the cost and the undo: `success`
 * for "Free", `danger` for "Costs money" or "Cannot be undone", `warning` for something partly so or not
 * known. The value says it in words; the tone only repeats it.
 */
function ActionFact({
  className,
  label,
  tone = "default",
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  label: React.ReactNode
  tone?: "default" | "success" | "warning" | "danger"
}) {
  return (
    <div data-slot="action-fact" data-tone={tone} className={cn("group/fact grid grid-cols-[5.5rem_1fr] items-baseline gap-3", className)} {...props}>
      <dt className="m-0 font-mono text-xs tracking-widest text-muted-foreground uppercase">{label}</dt>
      <dd className="m-0 text-sm [overflow-wrap:anywhere] group-data-[tone=danger]/fact:font-semibold group-data-[tone=danger]/fact:text-destructive group-data-[tone=success]/fact:font-semibold group-data-[tone=success]/fact:text-success group-data-[tone=warning]/fact:font-semibold group-data-[tone=warning]/fact:text-warning">
        {children}
      </dd>
    </div>
  )
}

export { ActionCard, ActionCardHeader, ActionCardTitle, ActionFacts, ActionFact }
