import * as React from "react"

import { cn, rendersSomething } from "../../lib/utils.ts"

/**
 * What happened, newest first (a factory's audit: a campaign joined, a clip refused, a channel
 * proposed). Each entry has a time, a title, optional detail, a `status` shown in words and a tone,
 * whose meaning is always read out too (`toneLabel`), so it is never only coloured. Keeps role="list",
 * which list-none would take away in Safari.
 */
function Timeline({ className, ...props }: React.ComponentProps<"ol">) {
  return (
    <ol
      data-slot="timeline"
      role="list"
      className={cn("m-0 flex list-none flex-col p-0", className)}
      {...props}
    />
  )
}

const TONE_WORD = { success: "Done:", warning: "Needs attention:", danger: "Failed:", live: "Running:", neutral: "" } as const

function TimelineItem({
  className,
  tone = "neutral",
  status,
  time,
  dateTime,
  title,
  toneLabel,
  children,
  ...props
}: Omit<React.ComponentProps<"li">, "title"> & {
  tone?: "neutral" | "success" | "warning" | "danger" | "live"
  /**
   * The outcome in a word or two ("Joined", "Refused", "Waiting for you"), shown before the title.
   * The state is said in words whatever it renders: a toned entry always reads `toneLabel` first.
   */
  status?: React.ReactNode
  /** Read before the title of every toned entry, so its state never rests on colour. Defaults by tone. */
  toneLabel?: string
  /** As people read it ("18:04", "Yesterday"). */
  time: React.ReactNode
  /** Machine-readable, for the `<time>` element (ISO 8601). */
  dateTime: string
  title: React.ReactNode
}) {
  // A status that puts nothing on the page draws no empty span. The state word does not depend on
  // it: a component passed as `status` may render nothing, and that cannot be seen from here.
  const shown = rendersSomething(status)
  return (
    <li
      data-slot="timeline-item"
      data-tone={tone}
      className={cn(
        "group/timeline relative grid grid-cols-[1.25rem_1fr] gap-x-3 pb-4 last:pb-0",
        // The rail between markers: decoration, drawn from the marker down to the next item.
        "before:absolute before:start-[calc(0.625rem-0.5px)] before:top-5 before:bottom-0 before:w-px before:bg-border last:before:hidden",
        className,
      )}
      {...props}
    >
      <span
        data-slot="timeline-marker"
        aria-hidden="true"
        className={cn(
          "mt-1.5 size-2.5 justify-self-center rounded-full bg-muted-foreground",
          "group-data-[tone=success]/timeline:bg-success group-data-[tone=warning]/timeline:bg-warning group-data-[tone=danger]/timeline:bg-destructive",
          "group-data-[tone=live]/timeline:bg-signal group-data-[tone=live]/timeline:animate-signal-pulse",
        )}
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
          <time data-slot="timeline-time" dateTime={dateTime} className="tabular-nums">
            {time}
          </time>
          {shown ? (
            <span
              data-slot="timeline-status"
              className={cn(
                "font-medium tracking-widest uppercase",
                "group-data-[tone=success]/timeline:text-success group-data-[tone=warning]/timeline:text-warning group-data-[tone=danger]/timeline:text-destructive group-data-[tone=live]/timeline:text-signal",
              )}
            >
              {status}
            </span>
          ) : null}
        </p>
        <p data-slot="timeline-title" className="m-0 text-sm font-medium [overflow-wrap:anywhere]">
          {tone !== "neutral" ? <span className="sr-only">{`${toneLabel ?? TONE_WORD[tone]} `}</span> : null}
          {title}
        </p>
        {children ? (
          <div data-slot="timeline-detail" className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
            {children}
          </div>
        ) : null}
      </div>
    </li>
  )
}

export { Timeline, TimelineItem }
