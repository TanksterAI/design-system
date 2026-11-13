import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "../../lib/utils.ts"

// shadcn/ui's Alert, styled for Ember Glass. Text sits on an opaque-enough tint in every variant, so
// it keeps 4.5:1 whatever is behind the panel. `role` defaults to "alert"; pass role={undefined} (or
// "status") for a static message that should not interrupt a screen reader. `success` is for an
// outcome the person wanted (approved, saved, done); `signal` is the live mint (paired, online).
const alertVariants = cva(
  "group/alert relative grid w-full gap-0.5 rounded-xl border px-4 py-3 text-left text-sm text-foreground has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-3 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "glass-inset *:[svg]:text-brand-text",
        success: "border-[color-mix(in_oklab,var(--success),transparent_45%)] bg-[color-mix(in_oklab,var(--success),var(--popover)_92%)] *:[svg]:text-success",
        warning: "border-[color-mix(in_oklab,var(--warning),transparent_45%)] bg-[color-mix(in_oklab,var(--warning),var(--popover)_92%)] *:[svg]:text-warning",
        destructive: "border-[color-mix(in_oklab,var(--destructive),transparent_40%)] bg-[color-mix(in_oklab,var(--destructive),var(--popover)_92%)] *:[svg]:text-destructive",
        signal: "border-[color-mix(in_oklab,var(--signal),transparent_45%)] bg-[color-mix(in_oklab,var(--signal),var(--popover)_92%)] *:[svg]:text-signal",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Alert({
  className,
  variant,
  role = "alert",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return <div data-slot="alert" role={role} className={cn(alertVariants({ variant }), className)} {...props} />
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("font-semibold group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3", className)}
      {...props}
    />
  )
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("text-sm text-pretty group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_p:not(:last-child)]:mb-3", className)}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription }
