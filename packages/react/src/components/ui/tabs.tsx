import * as React from "react"

import { cn } from "../../lib/utils.ts"

// Tabs: one panel of several shown at a time. The chosen tab is filled by an indicator that slides
// from the last one (the "spark": see theme.css), anchored by CSS to the tab with aria-selected="true",
// so it needs no inline style. The first tab (or `defaultValue`) is chosen when the page is rendered on
// the server, so the right panel is there before any script runs. Arrow keys, Home and End move between
// tabs and choose them; only the chosen tab is in the Tab order.

type TabsContextValue = { id: string; value: string; setValue: (value: string) => void }
const TabsContext = React.createContext<TabsContextValue | null>(null)
const useTabs = () => {
  const context = React.useContext(TabsContext)
  if (!context) throw new Error("Tabs parts must be used inside <Tabs>")
  return context
}
// A value may hold spaces; an id may not, so each run of them becomes a hyphen.
const part = (id: string, kind: "tab" | "panel", value: string) => `${id}-${kind}-${value.replace(/\s+/g, "-")}`

/** The tabs and their panels. Uncontrolled with `defaultValue`, or controlled with `value` and `onValueChange`. */
function Tabs({
  className,
  defaultValue,
  value: controlled,
  onValueChange,
  ...props
}: Omit<React.ComponentProps<"div">, "style" | "defaultValue"> & { defaultValue: string; value?: string; onValueChange?: (value: string) => void }) {
  const id = React.useId()
  const [own, setOwn] = React.useState(defaultValue)
  const value = controlled ?? own
  const setValue = React.useCallback(
    (next: string) => {
      setOwn(next)
      onValueChange?.(next)
    },
    [onValueChange]
  )
  return (
    <TabsContext.Provider value={{ id, value, setValue }}>
      <div data-slot="tabs" className={cn("flex flex-col gap-4", className)} {...props} />
    </TabsContext.Provider>
  )
}

/** The row of tabs. Give it an `aria-label` that says what the tabs choose between. */
function TabsList({ className, children, ...props }: Omit<React.ComponentProps<"div">, "style" | "role">) {
  return (
    <div data-slot="tabs-list" data-spark-scope="" role="tablist" className={cn("glass flex w-fit max-w-full flex-wrap gap-2 rounded-3xl p-1.5", className)} {...props}>
      <span data-slot="spark" aria-hidden="true" className="glow-primary rounded-full bg-primary" />
      {children}
    </div>
  )
}

function TabsTrigger({ className, value, onClick, onKeyDown, ...props }: Omit<React.ComponentProps<"button">, "style" | "role" | "type" | "value"> & { value: string }) {
  const tabs = useTabs()
  const selected = tabs.value === value
  return (
    <button
      type="button"
      role="tab"
      id={part(tabs.id, "tab", value)}
      data-slot="tabs-trigger"
      aria-selected={selected}
      aria-controls={part(tabs.id, "panel", value)}
      tabIndex={selected ? 0 : -1}
      className={cn(
        "relative inline-flex min-h-10 cursor-pointer items-center rounded-full border-0 bg-transparent px-3 text-sm text-muted-foreground transition-colors duration-feedback outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring aria-selected:bg-primary aria-selected:font-medium aria-selected:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50 sm:px-4",
        // Chromium matches :active on a disabled button too, and an inactive control does not answer a press.
        !props.disabled && "active:not-aria-[haspopup]:scale-[0.97]",
        className
      )}
      onClick={(event) => {
        onClick?.(event)
        tabs.setValue(value)
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        const keys = ["ArrowRight", "ArrowLeft", "Home", "End"]
        if (event.defaultPrevented || !keys.includes(event.key)) return
        const all = [...event.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')]
        const rtl = getComputedStyle(event.currentTarget).direction === "rtl"
        const here = all.indexOf(event.currentTarget)
        const step = event.key === "ArrowRight" ? (rtl ? -1 : 1) : event.key === "ArrowLeft" ? (rtl ? 1 : -1) : 0
        const next = event.key === "Home" ? all[0] : event.key === "End" ? all[all.length - 1] : all[(here + step + all.length) % all.length]
        event.preventDefault()
        next?.focus()
        next?.click()
      }}
      {...props}
    />
  )
}

/** The panel for one tab. Every panel is in the page; the ones for other tabs are hidden. */
function TabsContent({ className, value, ...props }: Omit<React.ComponentProps<"div">, "style" | "role" | "hidden"> & { value: string }) {
  const tabs = useTabs()
  return (
    <div
      role="tabpanel"
      id={part(tabs.id, "panel", value)}
      aria-labelledby={part(tabs.id, "tab", value)}
      data-slot="tabs-content"
      hidden={tabs.value !== value}
      tabIndex={0}
      className={cn("outline-none focus-visible:ring-3 focus-visible:ring-ring", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
