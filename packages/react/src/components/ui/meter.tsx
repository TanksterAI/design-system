import * as React from "react"

import { cn } from "../../lib/utils.ts"

// A meter (a value in a known range: time left on a code, storage used), on the native <meter>
// element, whose fill follows its `value` attribute. Base UI's Meter sizes its indicator with an inline
// style, which a nonce-only CSP blocks; the native element needs no style attribute and no JavaScript,
// and a product updates it by setting `value`. Give it a name: `aria-label`, or a <label> pointing at
// its id. The fill reaches 3:1 against the track; forced-colours styles live in theme.css.
function Meter({
  className,
  tone = "primary",
  min = 0,
  max = 100,
  ...props
}: React.ComponentProps<"meter"> & { tone?: "primary" | "signal" | "warning" | "destructive" }) {
  return (
    <meter
      data-slot="meter"
      data-tone={tone}
      min={min}
      max={max}
      className={cn(
        "block h-1.5 w-full appearance-none overflow-hidden rounded-full border-0 bg-muted [--meter-fill:var(--primary)]",
        "data-[tone=signal]:[--meter-fill:var(--signal)] data-[tone=warning]:[--meter-fill:var(--warning)] data-[tone=destructive]:[--meter-fill:var(--destructive)]",
        "[&::-webkit-meter-bar]:bg-none [&::-webkit-meter-bar]:h-full [&::-webkit-meter-bar]:rounded-full [&::-webkit-meter-bar]:border-0 [&::-webkit-meter-bar]:bg-muted",
        "[&::-webkit-meter-optimum-value]:bg-none [&::-webkit-meter-optimum-value]:rounded-full [&::-webkit-meter-optimum-value]:bg-(--meter-fill) [&::-webkit-meter-optimum-value]:transition-[inline-size] [&::-webkit-meter-optimum-value]:duration-1000",
        "[&::-webkit-meter-suboptimum-value]:bg-none [&::-webkit-meter-suboptimum-value]:rounded-full [&::-webkit-meter-suboptimum-value]:bg-(--meter-fill)",
        "[&::-webkit-meter-even-less-good-value]:bg-none [&::-webkit-meter-even-less-good-value]:rounded-full [&::-webkit-meter-even-less-good-value]:bg-(--meter-fill)",
        "[&::-moz-meter-bar]:bg-none [&::-moz-meter-bar]:rounded-full [&::-moz-meter-bar]:bg-(--meter-fill)",
        className,
      )}
      {...props}
    />
  )
}

export { Meter }
