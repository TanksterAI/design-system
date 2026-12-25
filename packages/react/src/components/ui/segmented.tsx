import * as React from "react"

import { cn } from "../../lib/utils.ts"

// A choice between a few options, as one glass pill with a filled indicator that slides to the chosen
// option (the "spark": see theme.css). Built on native radio buttons, so it renders the same on the
// server, works without JavaScript, submits with its form and is read as a radio group. The indicator
// is a plain element that CSS anchors to the chosen option: no inline style, no script. Browsers
// without anchor positioning fill the chosen option itself; nothing moves under reduced motion.

/**
 * A group of mutually exclusive options. `legend` names the group for assistive technology and is not
 * shown; the options say what they are. Give every `SegmentedOption` the same `name`.
 *
 * `level` is the pill's glass level. `popover` (the default) blurs what is behind it. `surface` is for a
 * group of options that is part of the page: the same fill and edge with no backdrop blur, so nothing is
 * redone when something moves over it (the spark does, on every frame).
 */
function Segmented({
  className,
  legend,
  level = "popover",
  children,
  ...props
}: Omit<React.ComponentProps<"fieldset">, "style"> & { legend: string; level?: "popover" | "surface" }) {
  return (
    <fieldset data-slot="segmented" data-spark-scope="" className={cn(level === "surface" ? "glass-surface" : "glass", "m-0 flex w-fit max-w-full flex-wrap gap-2 rounded-3xl border-0 p-1.5", className)} {...props}>
      <legend className="sr-only">{legend}</legend>
      <span data-slot="spark" aria-hidden="true" className="glow-primary rounded-full bg-primary" />
      {children}
    </fieldset>
  )
}

/** One option: a label around a native radio button that covers it, so the whole pill is the target. */
function SegmentedOption({ className, children, ...props }: Omit<React.ComponentProps<"input">, "type" | "style" | "children"> & { children: React.ReactNode }) {
  return (
    <label
      data-slot="segmented-option"
      className={cn(
        "relative inline-flex min-h-10 cursor-pointer items-center rounded-full px-3 text-sm text-muted-foreground transition-colors duration-feedback hover:text-foreground has-checked:bg-primary has-checked:font-medium has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring has-disabled:cursor-not-allowed has-disabled:opacity-50 sm:px-4",
        className
      )}
    >
      <input
        type="radio"
        data-slot="segmented-input"
        className="absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-full outline-none disabled:cursor-not-allowed"
        {...props}
      />
      {children}
    </label>
  )
}

export { Segmented, SegmentedOption }
