import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "../../lib/utils.ts"

const actionsVariants = cva("flex flex-wrap items-center gap-3", {
  variants: {
    justify: {
      start: "justify-start",
      end: "justify-end",
      between: "justify-between",
    },
  },
  defaultVariants: { justify: "start" },
})

/**
 * A row of buttons or button links, spaced the same on one line and when it wraps on a phone: two
 * controls side by side always go in an `Actions`, never loose in text or in a row with no gap, where
 * a wrapped second button lands touching the first.
 *
 * The primary action comes first in the source, so it is first in the focus and reading order (as
 * `Patterns/Approval` does with Approve). `justify="end"` moves the row to the end of a form or card;
 * `justify="between"` spreads it, and a control that wraps starts the next line at the start.
 */
function Actions({ className, justify, ...props }: Omit<React.ComponentProps<"div">, "style"> & VariantProps<typeof actionsVariants>) {
  return <div data-slot="actions" data-justify={justify ?? "start"} className={cn(actionsVariants({ justify }), className)} {...props} />
}

export { Actions, actionsVariants }
