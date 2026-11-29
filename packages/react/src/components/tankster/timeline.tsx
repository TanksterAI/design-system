import * as React from "react"

import { cn, hasText } from "../../lib/utils.ts"

/**
 * What happened, newest first (a factory's audit: a campaign joined, a clip refused, a channel
 * proposed). Each entry has a time, a title, optional detail and a tone. A toned entry shows its state
 * in a word (`status`), so it is never only coloured, for anyone. Keeps role="list", which list-none
 * would take away in Safari.
 */
function Timeline({ className, ...props }: Omit<React.ComponentProps<"ol">, "style">) {
  return (
    <ol
      data-slot="timeline"
      role="list"
      className={cn("m-0 flex list-none flex-col p-0", className)}
      {...props}
    />
  )
}

const TONE_WORD = { success: "Done", warning: "Needs attention", danger: "Failed", live: "Running" } as const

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
}: Omit<React.ComponentProps<"li">, "title" | "style"> & {
  /** Shown in place of a toned entry's status when it has none, or one that is not words (blank, or only digits). Defaults by tone. */
  toneLabel?: string
  /** As people read it ("18:04", "Yesterday"). */
  time: React.ReactNode
  /** Machine-readable, for the `<time>` element (ISO 8601). */
  dateTime: string
  title: React.ReactNode
} & (
    | {
        tone?: "neutral"
        /** The outcome in a word or two ("Joined", "Refused", "Waiting for you"), shown before the title. Needed with any other tone. */
        status?: string | number
      }
    | {
        tone: keyof typeof TONE_WORD
        /** The outcome in words ("Joined", "Refused", "Waiting for you"), shown before the title. A number alone, or digits alone, is no state word. */
        status: string
      }
  )) {
  // One visible word says the state, and it is read too. A toned entry with no status, or a blank
  // one, shows its tone's word instead of resting on colour. A label that is not text (from a
  // caller without types) is no label, and neither is one with no letter in it ("0", "404").
  const isWords = (value: unknown): value is string => typeof value === "string" && /\p{L}/u.test(value)
  const label = isWords(toneLabel) ? toneLabel.trim() : ""
  const fallback = tone === "neutral" ? undefined : label || TONE_WORD[tone]
  // A toned entry's status must be words: a bare number ("0") says nothing about the state.
  const said = tone === "neutral" ? hasText(status) : isWords(status)
  const word = said ? status : fallback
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
          {word !== undefined ? (
            <span
              data-slot="timeline-status"
              className={cn(
                "font-medium tracking-widest uppercase",
                "group-data-[tone=success]/timeline:text-success group-data-[tone=warning]/timeline:text-warning group-data-[tone=danger]/timeline:text-destructive group-data-[tone=live]/timeline:text-signal",
              )}
            >
              {word}
            </span>
          ) : null}
        </p>
        <p data-slot="timeline-title" className="m-0 text-sm font-medium [overflow-wrap:anywhere]">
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
