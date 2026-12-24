import * as React from "react"

import { cn } from "../../lib/utils.ts"
import { Button } from "../ui/button.tsx"
import { Meter } from "../ui/meter.tsx"

/*
 * The parts of a factory floor: work moving through stations, one line per stream of work. A product
 * composes them into its own screen (the CI Control Room's Factory Floor is the first) and owns every
 * word, every number and the state machine; the looks live here.
 *
 * States are always said in words. A held item carries a square mark and the word, a working item a
 * ring; colour only repeats what the words say. Nothing here takes a style prop.
 */

// One class string per station count, written out so Tailwind finds each one in the source. The first
// column holds the line's name; each station gets an equal share of what is left.
const GRID_COLUMNS = {
  1: "grid-cols-[minmax(6rem,8rem)_repeat(1,minmax(0,1fr))]",
  2: "grid-cols-[minmax(6rem,8rem)_repeat(2,minmax(0,1fr))]",
  3: "grid-cols-[minmax(6rem,8rem)_repeat(3,minmax(0,1fr))]",
  4: "grid-cols-[minmax(6rem,8rem)_repeat(4,minmax(0,1fr))]",
  5: "grid-cols-[minmax(6rem,8rem)_repeat(5,minmax(0,1fr))]",
  6: "grid-cols-[minmax(6rem,8rem)_repeat(6,minmax(0,1fr))]",
  7: "grid-cols-[minmax(6rem,8rem)_repeat(7,minmax(0,1fr))]",
  8: "grid-cols-[minmax(6rem,8rem)_repeat(8,minmax(0,1fr))]",
  9: "grid-cols-[minmax(6rem,8rem)_repeat(9,minmax(0,1fr))]",
  10: "grid-cols-[minmax(6rem,8rem)_repeat(10,minmax(0,1fr))]",
  11: "grid-cols-[minmax(6rem,8rem)_repeat(11,minmax(0,1fr))]",
  12: "grid-cols-[minmax(6rem,8rem)_repeat(12,minmax(0,1fr))]",
} as const

/**
 * The floor: a grid with a column for line names and one column per station, inside a box that
 * scrolls sideways on a narrow screen rather than squeezing the stations. Children, in order: an empty
 * corner (`FloorCorner`), one `FloorStation` per station, then for each line a `FloorLine` followed by
 * one `FloorCell` per station. Give it a name with `aria-label` or `aria-labelledby`: the box is a
 * focusable region, so a keyboard can scroll it.
 */
function FloorGrid({
  className,
  stations,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "style"> & {
  /** How many stations each line runs through, from 1 to 12. */
  stations: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12
}) {
  return (
    <div
      data-slot="floor"
      role="region"
      tabIndex={0}
      className="overflow-x-auto rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring"
      {...props}
    >
      <div data-slot="floor-grid" className={cn("grid min-w-[56rem] gap-1.5", GRID_COLUMNS[stations], className)}>
        {children}
      </div>
    </div>
  )
}

/** The empty top-left cell of a floor, above the line names. */
function FloorCorner() {
  return <span data-slot="floor-corner" aria-hidden="true" />
}

/**
 * One station's header: its name, a line of numbers in words ("3 · oldest 38 min"), a held gate when
 * there is one, and the agents working there. A station that does not run yet has a dashed edge and
 * says so in its own words (`meta`).
 */
function FloorStation({
  className,
  name,
  meta,
  gate,
  agents,
  running = true,
  ...props
}: Omit<React.ComponentProps<"div">, "children" | "style"> & {
  name: React.ReactNode
  /** The queue in words: "3 · oldest 38 min", or "Not running yet". */
  meta?: React.ReactNode
  /** A held gate, in words: "1 held". Left out when nothing is held. */
  gate?: React.ReactNode
  /** The agents at work here, by name. */
  agents?: readonly React.ReactNode[]
  running?: boolean
}) {
  return (
    <div
      data-slot="floor-station"
      data-running={running ? "true" : "false"}
      className={cn(
        "flex min-w-0 flex-col gap-1 border-b-2 border-border px-1 pt-1 pb-2 text-xs data-[running=false]:border-dashed",
        className,
      )}
      {...props}
    >
      <span className="font-semibold">{name}</span>
      {meta ? <span className="text-muted-foreground">{meta}</span> : null}
      {gate ? (
        <span data-slot="floor-gate" className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-[2px] bg-warning" />
          <span>
            <span className="sr-only">Held gate: </span>
            <span aria-hidden="true">Gate: </span>
            {gate}
          </span>
        </span>
      ) : null}
      {agents && agents.length > 0 ? (
        <ul data-slot="floor-agents" role="list" aria-label="Agents here" className="m-0 flex list-none flex-col gap-0.5 p-0 text-muted-foreground">
          {agents.map((agent, i) => (
            <li key={i} className="inline-flex items-center gap-1">
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-signal" />
              {agent}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

/** A line's name, at the start of its row, with its state in words under it ("11 moving, 3 held"). */
function FloorLine({
  className,
  name,
  state,
  ...props
}: Omit<React.ComponentProps<"div">, "children" | "style"> & {
  name: React.ReactNode
  state?: React.ReactNode
}) {
  return (
    <div data-slot="floor-line" className={cn("flex min-w-0 flex-col justify-center gap-0.5 pe-1", className)} {...props}>
      <span className="font-semibold">{name}</span>
      {state ? <span className="text-xs text-muted-foreground">{state}</span> : null}
    </div>
  )
}

/**
 * One station on one line: the items there, as `WorkToken`s, or a short note in words ("Idle",
 * "Console live"). A station that does not run yet is an empty dashed box (`running={false}`); the
 * floor says once, in a line under it, what will light it.
 */
function FloorCell({
  className,
  running = true,
  note,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "style"> & {
  running?: boolean
  note?: React.ReactNode
}) {
  return (
    <div
      data-slot="floor-cell"
      data-running={running ? "true" : "false"}
      className={cn(
        "flex min-h-16 min-w-0 flex-col gap-2 rounded-xl p-1.5",
        "data-[running=true]:bg-inset data-[running=false]:border data-[running=false]:border-dashed data-[running=false]:border-border",
        className,
      )}
      {...props}
    >
      {running ? children : null}
      {running && note ? <span className="text-xs text-muted-foreground">{note}</span> : null}
    </div>
  )
}

const TOKEN_STATE_WORDS = {
  moving: "Moving",
  working: "Agent working",
  held: "Held",
  waiting: "Waiting",
  done: "Done",
} as const

/**
 * One item on the floor (a pull request, a run): a real button that opens its details, pressed while
 * they are shown. Its state is a visible word on its first line ("Held"), read first by a screen
 * reader too, then what it is (`repo`, `number`) and its status ("38 min"); the mark only repeats it. A held item has a square amber mark
 * and an amber edge; an agent working on it, a signal ring. `station` names where it is for screen
 * readers, since the grid's column is only seen.
 */
function WorkToken({
  className,
  repo,
  number,
  status,
  state = "moving",
  station,
  selected,
  ...props
}: Omit<React.ComponentProps<"button">, "children" | "style" | "aria-pressed"> & {
  /** What it is: a repository, a stream ("Launch drafts"). */
  repo: React.ReactNode
  /** Its number, when it has one: "#7". */
  number?: React.ReactNode
  /** Its status in words, after the state word: "38 min", "15:20". */
  status?: React.ReactNode
  state?: "moving" | "working" | "held" | "waiting" | "done"
  /** The station it is at, said to screen readers only. */
  station?: string
  /** Pressed while its details are open. */
  selected?: boolean
}) {
  return (
    <button
      type="button"
      data-slot="work-token"
      data-state={state}
      aria-pressed={selected ? "true" : "false"}
      className={cn(
        "flex w-full min-w-0 items-start gap-1.5 rounded-lg border border-input bg-popover px-2 py-1.5 text-start text-xs text-foreground",
        "transition-[border-color,box-shadow] duration-feedback outline-none",
        "data-[state=held]:border-warning data-[state=working]:border-signal",
        "hover:border-ring hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "aria-pressed:outline-solid aria-pressed:outline-2 aria-pressed:-outline-offset-4 aria-pressed:outline-ring",
        // Chromium matches :active on a disabled button too, and an inactive control does not answer a press.
        !props.disabled && "active:not-aria-[haspopup]:scale-[0.97]",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        data-slot="work-token-mark"
        className={cn(
          "mt-1 size-2 shrink-0 rounded-full bg-muted-foreground",
          state === "held" && "rounded-[2px] bg-warning",
          state === "working" && "bg-signal",
          state === "done" && "bg-success",
        )}
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span data-slot="work-token-state" className="font-semibold">
          {TOKEN_STATE_WORDS[state]}
        </span>
        <span className="font-semibold [overflow-wrap:break-word]">{repo}</span>
        {number || status ? (
          <span className="text-muted-foreground">
            {number ? <strong className="font-semibold text-foreground">{number}</strong> : null}
            {number && status ? " " : null}
            {status}
          </span>
        ) : null}
        {station ? <span className="sr-only">{`at ${station}`}</span> : null}
      </span>
    </button>
  )
}

const SEGMENT_CLASSES = {
  moving: "bg-signal",
  held: "bg-warning",
  idle: "bg-inset",
  off: "border border-dashed border-muted-foreground",
} as const

/**
 * A line at a glance, for a phone: one segment per station, from the first to the last. The segments
 * only repeat what `label` says in words, so they are hidden from screen readers and `label` is
 * required; it is shown under the strip.
 */
function LineStrip({
  className,
  segments,
  label,
  ...props
}: Omit<React.ComponentProps<"div">, "children" | "style"> & {
  segments: readonly ("moving" | "held" | "idle" | "off")[]
  /** What the strip shows, in words: "Held at Verify and Review". */
  label: React.ReactNode
}) {
  return (
    <div data-slot="line-strip" className={cn("flex flex-col gap-1.5", className)} {...props}>
      <span aria-hidden="true" className="flex gap-0.5">
        {segments.map((s, i) => (
          <span key={i} data-segment={s} className={cn("h-2 min-w-0 flex-1 rounded-[2px]", SEGMENT_CLASSES[s])} />
        ))}
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  )
}

/**
 * Free allowances and spend, as one ribbon: the next wall first, in words, then one `BudgetItem` per
 * budget. On a narrow screen the items scroll sideways inside it.
 */
function BudgetRibbon({
  className,
  title,
  wall,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title" | "style"> & {
  title: React.ReactNode
  /** The next budget to run out, and when, in words. */
  wall?: React.ReactNode
}) {
  const id = React.useId()
  return (
    <section data-slot="budget-ribbon" aria-labelledby={id} className={cn("flex flex-col gap-3", className)} {...props}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id={id} className="m-0 text-base font-semibold">
          {title}
        </h2>
        {wall ? <p className="m-0 text-sm">{wall}</p> : null}
      </div>
      <ul
        data-slot="budget-list"
        role="list"
        tabIndex={0}
        aria-labelledby={id}
        className="m-0 grid list-none auto-cols-[minmax(9rem,1fr)] grid-flow-col gap-3 overflow-x-auto rounded-lg p-0 outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        {children}
      </ul>
    </section>
  )
}

/**
 * One budget: its name, its state in a word ("Amber", "Fine"), a meter of its use, and the numbers.
 * The meter's name is built from the name and the word, so it is never only a colour.
 */
function BudgetItem({
  className,
  name,
  state,
  detail,
  value,
  tone = "signal",
  ...props
}: Omit<React.ComponentProps<"li">, "children" | "style"> & {
  name: string
  /** The state, in one word: "Fine", "Amber", "£0". */
  state: string
  /** The numbers: "61k of 100k today". */
  detail?: React.ReactNode
  /** Percent used, 0 to 100. */
  value: number
  tone?: "primary" | "signal" | "warning" | "destructive"
}) {
  return (
    <li data-slot="budget-item" className={cn("flex min-w-0 flex-col gap-1", className)} {...props}>
      <span className="flex justify-between gap-2 text-xs">
        <span className="font-semibold">{name}</span>
        <span className="text-muted-foreground">{state}</span>
      </span>
      <Meter tone={tone} value={value} aria-label={`${name}: ${Math.round(value)}% used, ${state}`} />
      {detail ? <span className="text-xs text-muted-foreground">{detail}</span> : null}
    </li>
  )
}

/**
 * A replay control: a native range input for the time, its label, and the time it stands at, in an
 * `<output>` the screen reader also hears as the input's value text. The product owns the value and
 * what moving it does; the page shows that the view is a replay, and that actions are off.
 */
function Scrubber({
  className,
  label,
  valueText,
  min = 0,
  max = 100,
  step = 1,
  ...props
}: Omit<React.ComponentProps<"input">, "type" | "style" | "children" | "id"> & {
  label: React.ReactNode
  /** The time the input stands at, in words: "14:20". */
  valueText: string
}) {
  const id = React.useId()
  return (
    <div data-slot="scrubber" className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span className="flex justify-between gap-2 text-xs">
        <label htmlFor={id} className="text-muted-foreground">
          {label}
        </label>
        <output htmlFor={id} aria-hidden="true" className="font-semibold tabular-nums">
          {valueText}
        </output>
      </span>
      <input
        id={id}
        type="range"
        data-slot="scrubber-input"
        min={min}
        max={max}
        step={step}
        aria-valuetext={valueText}
        className="h-6 w-full cursor-pointer accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring"
        {...props}
      />
    </div>
  )
}

/**
 * Where a person asks an agent something or tells it what to do: a labelled text box, a submit button
 * and, under them, suggested asks (`Button`s the product supplies as children) and a line of notes
 * (`hint`). It is a real form: the product handles its submit.
 */
function CommandBar({
  className,
  label,
  placeholder,
  submitLabel,
  hint,
  inputProps,
  children,
  ...props
}: Omit<React.ComponentProps<"form">, "style"> & {
  label: React.ReactNode
  placeholder?: string
  submitLabel: React.ReactNode
  /** A line under the suggestions: what the agent may and may not do. */
  hint?: React.ReactNode
  /** Passed to the text box: name, value, onChange. */
  inputProps?: Omit<React.ComponentProps<"input">, "style" | "id" | "type">
}) {
  const id = React.useId()
  const hintId = `${id}-hint`
  return (
    <form data-slot="command-bar" className={cn("flex flex-col gap-2.5", className)} {...props}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-0 flex-[1_1_20rem] flex-col gap-1.5">
          <label htmlFor={id} className="text-sm font-semibold">
            {label}
          </label>
          <input
            id={id}
            type="text"
            data-slot="input"
            autoComplete="off"
            placeholder={placeholder}
            aria-describedby={hint ? hintId : undefined}
            className="h-11 w-full min-w-0 rounded-xl border border-input bg-inset px-3.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring"
            {...inputProps}
          />
        </div>
        <Button type="submit" size="lg" className="h-11 shrink-0">
          {submitLabel}
        </Button>
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
      {hint ? (
        <p id={hintId} className="m-0 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </form>
  )
}

const PLAN_KIND_WORDS = {
  write: "Write · passkey",
  free: "Free",
  yours: "Yours",
  unavailable: "Not available yet",
} as const

/** An agent's plan: numbered steps, in the order they run. */
function Plan({ className, ...props }: Omit<React.ComponentProps<"ol">, "style">) {
  return <ol data-slot="plan" role="list" className={cn("m-0 flex list-none flex-col gap-2 p-0 [counter-reset:plan]", className)} {...props} />
}

/**
 * One step of a plan. Its kind is said in words first: a write that needs a passkey, a free step, a
 * step that is the person's alone, or one that cannot run yet. A step that cannot run yet is never
 * dressed as one that can. `facts` holds the cost and the undo.
 */
function PlanStep({
  className,
  kind,
  facts,
  children,
  ...props
}: Omit<React.ComponentProps<"li">, "style"> & {
  kind: "write" | "free" | "yours" | "unavailable"
  facts?: React.ReactNode
}) {
  return (
    <li
      data-slot="plan-step"
      data-kind={kind}
      className={cn(
        "glass-inset flex gap-2.5 rounded-xl px-3 py-2.5 [counter-increment:plan]",
        "before:min-w-4 before:font-mono before:text-xs before:text-muted-foreground before:content-[counter(plan)]",
        className,
      )}
      {...props}
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span
            data-slot="plan-step-kind"
            className={cn(
              "inline-flex h-5 items-center rounded-full border px-2 text-xs font-medium",
              kind === "write" ? "border-warning" : "border-border",
              kind === "unavailable" && "border-dashed",
            )}
          >
            {PLAN_KIND_WORDS[kind]}
          </span>
          <span className="font-semibold">{children}</span>
        </span>
        {facts ? <span className="text-xs text-muted-foreground">{facts}</span> : null}
      </span>
    </li>
  )
}

/**
 * The pane beside a floor or list that holds what a person is working on: what needs them, an item's
 * details, a plan, or an approval waiting on their phone. One pane, its content swapped in place, so
 * the floor never leaves the screen. Name it with `aria-labelledby` (its current heading).
 */
function ContextPane({ className, ...props }: Omit<React.ComponentProps<"aside">, "style">) {
  return <aside data-slot="context-pane" className={cn("glass flex min-w-0 flex-col gap-4 rounded-2xl p-5", className)} {...props} />
}

export {
  FloorGrid,
  FloorCorner,
  FloorStation,
  FloorLine,
  FloorCell,
  WorkToken,
  LineStrip,
  BudgetRibbon,
  BudgetItem,
  Scrubber,
  CommandBar,
  Plan,
  PlanStep,
  ContextPane,
}
