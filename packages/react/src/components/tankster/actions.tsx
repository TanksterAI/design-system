import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "../../lib/utils.ts"

const actionsVariants = cva("flex flex-wrap items-center gap-3", {
  variants: {
    align: {
      start: "justify-start",
      end: "justify-end",
      between: "justify-between",
    },
  },
  defaultVariants: { align: "start" },
})

/**
 * A row of buttons or button links, spaced the same on one line and when it wraps on a phone: two
 * controls side by side always go in an `Actions`, never loose in a paragraph, where a wrapped
 * second button lands touching the first. The primary action comes first in the source (the focus
 * and reading order); `align="end"` puts the row at the end of a form or card.
 */
function Actions({ className, align, ...props }: Omit<React.ComponentProps<"div">, "style"> & VariantProps<typeof actionsVariants>) {
  return <div data-slot="actions" data-align={align ?? "start"} className={cn(actionsVariants({ align }), className)} {...props} />
}

export { Actions, actionsVariants }
