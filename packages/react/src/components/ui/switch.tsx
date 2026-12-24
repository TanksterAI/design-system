import * as React from "react"

import { cn } from "../../lib/utils.ts"

// A switch built on a native checkbox with role="switch", styled with CSS only. Deliberately not
// Base UI's Switch: that renders a hidden input with an inline style (blocked by the products'
// nonce-only CSP) and only gets its accessible name from a client-side effect, so it breaks on
// server-rendered pages. This one renders identically on the server, works without JavaScript,
// takes its name from a <label> like any input, and submits with its form.
//
// Same visual language as shadcn/ui's Switch: an ember track with a soft glow when on, a 3:1 edge
// when off, a springy thumb. Forced-colours styles live in theme.css (data-slot selectors).
function Switch({
  className,
  size = "default",
  onChange,
  onCheckedChange,
  ...props
}: Omit<React.ComponentProps<"input">, "type" | "size" | "role"> & {
  size?: "sm" | "default"
  onCheckedChange?: (checked: boolean) => void
}) {
  return (
    <span
      data-slot="switch"
      data-size={size}
      className={cn(
        "group/switch relative inline-flex shrink-0 data-[size=default]:h-6.5 data-[size=default]:w-11 data-[size=sm]:h-5 data-[size=sm]:w-8.5",
        className
      )}
    >
      <input
        type="checkbox"
        role="switch"
        data-slot="switch-input"
        // The input covers the track exactly (44 x 26 px, or 34 x 24 px when small: at least the
        // 24 px WCAG minimum) and never overhangs, so it cannot steal clicks from its neighbours.
        className="peer absolute inset-0 m-0 cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed group-data-[size=sm]/switch:-inset-y-0.5"
        onChange={(event) => {
          onChange?.(event)
          onCheckedChange?.(event.currentTarget.checked)
        }}
        {...props}
      />
      <span
        aria-hidden="true"
        data-slot="switch-track"
        className="pointer-events-none absolute inset-0 rounded-full border border-input bg-[color-mix(in_oklab,var(--foreground),transparent_92%)] transition-[background-color,border-color,box-shadow] duration-200 peer-checked:border-transparent peer-checked:bg-primary peer-checked:shadow-[0_0_16px_color-mix(in_oklab,var(--primary),transparent_50%)] peer-focus-visible:ring-3 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background peer-disabled:opacity-50 peer-enabled:peer-hover:border-ring"
      />
      <span
        aria-hidden="true"
        data-slot="switch-thumb"
        className="pointer-events-none absolute start-[3px] top-1/2 -translate-y-1/2 rounded-full bg-muted-foreground shadow-sm transition-[translate,background-color] duration-300 ease-spring peer-checked:bg-primary-foreground peer-disabled:opacity-50 group-data-[size=default]/switch:size-5 group-data-[size=sm]/switch:size-3.5 group-data-[size=default]/switch:peer-checked:translate-x-[18px] group-data-[size=sm]/switch:peer-checked:translate-x-3.5 rtl:group-data-[size=default]/switch:peer-checked:-translate-x-[18px] rtl:group-data-[size=sm]/switch:peer-checked:-translate-x-3.5"
      />
    </span>
  )
}

export { Switch }
