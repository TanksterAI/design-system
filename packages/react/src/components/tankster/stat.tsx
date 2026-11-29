import * as React from "react"
import { ArrowDownRightIcon, ArrowRightIcon, ArrowUpRightIcon } from "lucide-react"

import { cn } from "../../lib/utils.ts"

/**
 * A row of headline numbers (the money strip: earned this month, spent, posts today). A description
 * list: each `Stat` is a term (its label) and its details (the value, and an optional change). Put
 * every `Stat` inside a `StatGroup`.
 */
function StatGroup({ className, ...props }: Omit<React.ComponentProps<"dl">, "style">) {
  return (
    <dl
      data-slot="stat-group"
      className={cn("m-0 grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3", className)}
      {...props}
    />
  )
}

const TREND_ICON = { up: ArrowUpRightIcon, down: ArrowDownRightIcon, flat: ArrowRightIcon } as const

/**
 * One headline number. The value rises in once when it is drawn (give it a new `key` when the number
 * changes, so a live page replays it); the global reduced-motion rule stops that. A change says its
 * direction in words (`upLabel`, `downLabel`, `flatLabel`, read before it), and its tone says whether
 * the change is good: a cost going up is `negative`, earnings going up are `positive`. The colour is
 * never the only signal.
 */
function Stat({
  className,
  label,
  value,
  change,
  trend,
  tone = "neutral",
  upLabel = "Up:",
  downLabel = "Down:",
  flatLabel = "No change:",
  ...props
}: Omit<React.ComponentProps<"div">, "children" | "style"> & {
  label: React.ReactNode
  value: React.ReactNode
  /** The change, in words and numbers ("18% on last month"). */
  change?: React.ReactNode
  /** The direction, said in words before the change. Without it, the change carries its own words. */
  trend?: "up" | "down" | "flat"
  tone?: "positive" | "negative" | "neutral"
  upLabel?: string
  downLabel?: string
  flatLabel?: string
}) {
  const Icon = trend ? TREND_ICON[trend] : null
  const said = trend === "up" ? upLabel : trend === "down" ? downLabel : trend === "flat" ? flatLabel : null
  return (
    <div
      data-slot="stat"
      className={cn("glass-inset flex min-w-0 flex-col gap-1 rounded-xl px-4 py-3", className)}
      {...props}
    >
      <dt data-slot="stat-label" className="text-sm text-muted-foreground">
        {label}
      </dt>
      <dd
        data-slot="stat-value"
        className="m-0 animate-rise text-2xl leading-tight font-semibold tracking-tight tabular-nums"
      >
        {value}
      </dd>
      {change != null && change !== false && change !== "" ? (
        <dd
          data-slot="stat-change"
          data-trend={trend}
          data-tone={tone}
          className={cn(
            // Muted unless the change is good or bad.
            "m-0 inline-flex items-center gap-1 text-sm text-muted-foreground tabular-nums",
            "data-[tone=positive]:text-success data-[tone=negative]:text-destructive",
          )}
        >
          {Icon ? <Icon aria-hidden="true" className="size-4 shrink-0" /> : null}
          <span>
            {said ? <span className="sr-only">{`${said} `}</span> : null}
            {change}
          </span>
        </dd>
      ) : null}
    </div>
  )
}

export { Stat, StatGroup }
