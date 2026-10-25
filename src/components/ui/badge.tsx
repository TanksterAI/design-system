import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "../../lib/utils"

// shadcn/ui's Badge (Base UI), styled for Ember Glass. `signal` and `warning` are Tankster tones.
const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-3 focus-visible:ring-ring [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "border-glass-border text-muted-foreground",
        signal: "border-[color-mix(in_oklab,var(--signal),transparent_60%)] bg-[color-mix(in_oklab,var(--signal),transparent_88%)] text-signal",
        warning: "border-[color-mix(in_oklab,var(--warning),transparent_60%)] bg-[color-mix(in_oklab,var(--warning),transparent_88%)] text-warning",
        destructive: "border-[color-mix(in_oklab,var(--destructive),transparent_60%)] bg-[color-mix(in_oklab,var(--destructive),transparent_88%)] text-destructive",
        ghost: "text-muted-foreground hover:bg-accent",
        link: "text-brand-text underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
