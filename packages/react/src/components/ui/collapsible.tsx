import * as React from "react"
import { ChevronRightIcon } from "lucide-react"

import { cn } from "../../lib/utils.ts"

// shadcn/ui's Collapsible, with its structure, data-slot names and defaultOpen prop, built on the native
// <details> and <summary> instead of Base UI's: Base UI's panel opens and closes only after a client
// effect, and products render this on the server without hydrating. The browser opens and closes it,
// with the keyboard too, and find-in-page opens it. Closed unless `defaultOpen`.
function Collapsible({
  className,
  defaultOpen = false,
  ...props
}: Omit<React.ComponentProps<"details">, "open"> & {
  /** Open when the page loads. */
  defaultOpen?: boolean
}) {
  return <details data-slot="collapsible" open={defaultOpen || undefined} className={cn("group/collapsible", className)} {...props} />
}

/** What opens it: the summary line, with a chevron that turns when open. Keep it short; it is the control's name. At least 24 px tall: a target (WCAG 2.5.8). */
function CollapsibleTrigger({ className, children, ...props }: React.ComponentProps<"summary">) {
  return (
    <summary
      data-slot="collapsible-trigger"
      className={cn(
        "flex min-h-6 w-fit list-none items-center gap-2 rounded-md text-sm font-semibold text-foreground underline-offset-4 outline-none select-none hover:underline active:not-aria-[haspopup]:scale-[0.97] focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden",
        className,
      )}
      {...props}
    >
      <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform duration-feedback group-open/collapsible:rotate-90" />
      {children}
    </summary>
  )
}

function CollapsibleContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="collapsible-content" className={cn("flex flex-col gap-3 pt-3", className)} {...props} />
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent }
