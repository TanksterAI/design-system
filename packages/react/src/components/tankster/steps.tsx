import * as React from "react"
import { CheckIcon, XIcon } from "lucide-react"

import { cn } from "../../lib/utils.ts"

/**
 * An ordered list of steps (pairing: copy the message, send it, sign in; an approval: approved, picked
 * up, ran). The list numbers itself, so the markup carries no numbers to keep in sync; the current step
 * has aria-current="step", and a done or failed step says so in words, so no state relies on colour.
 * It keeps role="list", which list-none would otherwise take away in Safari.
 */
function Steps({ className, ...props }: React.ComponentProps<"ol">) {
  return (
    <ol
      data-slot="steps"
      // list-none removes list semantics in Safari and VoiceOver; the role puts them back.
      role="list"
      className={cn("m-0 flex list-none flex-col gap-2.5 p-0 [counter-reset:step]", className)}
      {...props}
    />
  )
}

function Step({
  className,
  state = "upcoming",
  doneLabel = "Done:",
  failedLabel = "Failed:",
  children,
  ...props
}: React.ComponentProps<"li"> & {
  state?: "upcoming" | "current" | "done" | "failed"
  /** Read before a done step's text, for screen readers. */
  doneLabel?: string
  /** Read before a failed step's text, for screen readers. */
  failedLabel?: string
}) {
  const label = state === "done" ? doneLabel : state === "failed" ? failedLabel : null
  return (
    <li
      data-slot="step"
      data-state={state}
      aria-current={state === "current" ? "step" : undefined}
      className={cn("group/step flex items-center gap-2.5 text-sm [counter-increment:step]", className)}
      {...props}
    >
      <span
        data-slot="step-marker"
        aria-hidden="true"
        className={cn(
          "inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-input font-mono text-[0.6875rem] font-semibold text-muted-foreground transition-[background-color,border-color,color,box-shadow] duration-200 ease-out",
          "before:content-[counter(step)] group-data-[state=done]/step:before:content-none group-data-[state=failed]/step:before:content-none",
          "group-data-[state=current]/step:border-primary group-data-[state=current]/step:bg-[color-mix(in_oklab,var(--primary),transparent_88%)] group-data-[state=current]/step:text-brand-text group-data-[state=current]/step:shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary),transparent_90%)]",
          "group-data-[state=done]/step:border-success group-data-[state=done]/step:bg-[color-mix(in_oklab,var(--success),transparent_88%)] group-data-[state=done]/step:text-success",
          "group-data-[state=failed]/step:border-destructive group-data-[state=failed]/step:bg-[color-mix(in_oklab,var(--destructive),transparent_88%)] group-data-[state=failed]/step:text-destructive",
        )}
      >
        {state === "done" ? <CheckIcon className="size-3.5" /> : state === "failed" ? <XIcon className="size-3.5" /> : null}
      </span>
      <span className="min-w-0">
        {label ? <span className="sr-only">{`${label} `}</span> : null}
        {children}
      </span>
    </li>
  )
}

export { Steps, Step }
