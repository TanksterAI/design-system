import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "../../lib/utils.ts"

/**
 * An empty screen or list: what is missing, why, and the one thing to do next. Follows shadcn/ui's
 * Base UI empty state. The title says the state in words; the icon is decoration (`aria-hidden`).
 */
function Empty({ className, ...props }: Omit<React.ComponentProps<"div">, "style">) {
  return (
    <div
      data-slot="empty"
      className={cn(
        "flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-5 rounded-xl border border-dashed border-border p-6 text-center text-balance",
        className,
      )}
      {...props}
    />
  )
}

function EmptyHeader({ className, ...props }: Omit<React.ComponentProps<"div">, "style">) {
  return <div data-slot="empty-header" className={cn("flex max-w-sm flex-col items-center gap-2", className)} {...props} />
}

const emptyMediaVariants = cva("flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0", {
  variants: {
    variant: {
      default: "mb-1 [&_svg]:size-7 [&_svg]:text-muted-foreground",
      icon: "mb-1 size-12 rounded-xl bg-muted text-brand-text [&_svg:not([class*='size-'])]:size-6",
    },
  },
  defaultVariants: { variant: "default" },
})

function EmptyMedia({
  className,
  variant = "default",
  ...props
}: Omit<React.ComponentProps<"div">, "style"> & VariantProps<typeof emptyMediaVariants>) {
  return (
    <div
      data-slot="empty-icon"
      data-variant={variant}
      aria-hidden="true"
      className={cn(emptyMediaVariants({ variant, className }))}
      {...props}
    />
  )
}

function EmptyTitle({ className, ...props }: Omit<React.ComponentProps<"div">, "style">) {
  return <div data-slot="empty-title" className={cn("text-lg leading-tight font-semibold", className)} {...props} />
}

function EmptyDescription({ className, ...props }: Omit<React.ComponentProps<"p">, "style">) {
  return (
    <p
      data-slot="empty-description"
      className={cn("m-0 text-sm text-pretty text-muted-foreground [&>a]:underline [&>a]:underline-offset-4", className)}
      {...props}
    />
  )
}

function EmptyContent({ className, ...props }: Omit<React.ComponentProps<"div">, "style">) {
  return (
    <div
      data-slot="empty-content"
      className={cn("flex w-full max-w-sm min-w-0 flex-col items-center gap-3 text-balance", className)}
      {...props}
    />
  )
}

export { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyContent, EmptyMedia, emptyMediaVariants }
