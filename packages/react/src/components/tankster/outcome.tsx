import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "../../lib/utils.ts"

const outcomeIconVariants = cva(
  "inline-flex size-14 shrink-0 items-center justify-center rounded-full border [&_svg]:size-7",
  {
    variants: {
      tone: {
        success: "border-success bg-[color-mix(in_oklab,var(--success),transparent_88%)] text-success",
        danger: "border-destructive bg-[color-mix(in_oklab,var(--destructive),transparent_88%)] text-destructive",
        warning: "border-warning bg-[color-mix(in_oklab,var(--warning),transparent_88%)] text-warning",
        neutral: "border-input bg-muted text-muted-foreground",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
)

/**
 * The end of a flow, said so it cannot be missed: a large icon in a tinted ring, a heading and what
 * happened (approved, declined, expired, failed, done). It replaces the controls that led to it, so a
 * finished action never looks like a disabled button. The heading says the outcome in words, so the
 * colour is never the only signal. Give it the page's main heading with `level={1}` when it is the
 * whole screen. After a press, the page moves focus to the title (it has tabIndex -1 for that, so it
 * is focusable by script and never in the tab order): a region that arrives already filled is often
 * not read. Keep the role="status" region it sits in, and update the outcome in place, so later
 * changes are announced and focus stays on the heading.
 * `success`: the outcome the person wanted. `danger`: it failed. `warning`: it did not happen (expired,
 * already used). `neutral`: the person stopped it (declined, cancelled).
 */
function Outcome({
  className,
  tone,
  icon,
  title,
  level = 2,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> &
  VariantProps<typeof outcomeIconVariants> & {
    icon: React.ReactNode
    title: React.ReactNode
    /** The heading level of the title: 1 when the outcome is the page's main heading. */
    level?: 1 | 2 | 3
  }) {
  const Heading = `h${level}` as "h1" | "h2" | "h3"
  return (
    <div
      data-slot="outcome"
      data-tone={tone ?? "neutral"}
      className={cn("flex flex-col items-center gap-3 text-center", className)}
      {...props}
    >
      <span data-slot="outcome-icon" aria-hidden="true" className={outcomeIconVariants({ tone })}>
        {icon}
      </span>
      {/* Focused only by script, as what a screen reader announces (rule 14): no focus ring, it is not a control. */}
      <Heading data-slot="outcome-title" tabIndex={-1} className="m-0 text-2xl font-semibold tracking-tight outline-none [overflow-wrap:anywhere]">
        {title}
      </Heading>
      {children ? (
        <div data-slot="outcome-description" className="m-0 max-w-prose text-sm text-muted-foreground [overflow-wrap:anywhere]">
          {children}
        </div>
      ) : null}
    </div>
  )
}

export { Outcome, outcomeIconVariants }
