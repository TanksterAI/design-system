import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "../../lib/utils.ts"

const dotVariants = cva("relative inline-block size-2.5 shrink-0 rounded-full", {
  variants: {
    tone: {
      live: "bg-signal glow-signal animate-signal-pulse",
      idle: "bg-muted-foreground",
      success: "bg-success",
      warning: "bg-warning",
      danger: "bg-destructive",
    },
  },
  defaultVariants: { tone: "idle" },
})

/**
 * A status headline: a coloured dot and a title, with optional detail underneath. The colour is never
 * the only signal: the title says the state in words. Wrap it in role="status" where it updates live,
 * with aria-atomic="false" so a change to the detail is read alone, not the whole card again, and
 * keep buttons outside that region.
 * `live` is something running now (it pulses); `success` is something that finished as wanted.
 */
function StatusIndicator({
  className,
  tone,
  title,
  detail,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> &
  VariantProps<typeof dotVariants> & { title: React.ReactNode; detail?: React.ReactNode }) {
  return (
    <div data-slot="status-indicator" data-tone={tone ?? "idle"} className={cn("grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1", className)} {...props}>
      <span aria-hidden="true" className={dotVariants({ tone })} />
      <span className="text-lg leading-tight font-semibold">{title}</span>
      {detail ? <span className="col-start-2 text-sm text-muted-foreground">{detail}</span> : null}
    </div>
  )
}

export { StatusIndicator, dotVariants as statusDotVariants }
