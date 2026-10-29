import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "../../lib/utils.ts"

// shadcn/ui's Badge (Base UI), styled for Ember Glass. `signal` and `warning` are Tankster tones.
// `orbit` turns a tinted badge into the orbit chip: a highlight travels round its edge while something
// is in progress (stopped under reduced motion; see the `orbit` utility in @tanksterai/css).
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

// The orbit chip replaces the tint with an opaque fill (the tone mixed into popover) inside a moving
// gradient edge, so its colours come from here rather than from the variant.
const orbitTones = {
  signal: "orbit text-signal [--orbit-tone:var(--signal)]",
  warning: "orbit text-warning [--orbit-tone:var(--warning)]",
  destructive: "orbit text-destructive [--orbit-tone:var(--destructive)]",
} as const

function Badge({
  className,
  variant = "default",
  orbit = false,
  render,
  ...props
}: useRender.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    /** The orbit chip, for `signal`, `warning` (the default tone) and `destructive`. */
    orbit?: boolean
  }) {
  const tone = variant === "signal" || variant === "destructive" ? variant : "warning"
  const classes = orbit
    ? cn(badgeVariants({ variant: null }), orbitTones[tone], className)
    : cn(badgeVariants({ variant }), className)
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: classes,
        ...(orbit ? { "data-orbit": "" } : {}),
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
