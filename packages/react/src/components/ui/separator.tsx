"use client"

import { Separator as SeparatorPrimitive } from "@base-ui/react/separator"

import { cn } from "../../lib/utils.ts"

// shadcn/ui's Separator (Base UI). Base UI sets data-orientation; shadcn's data-horizontal and
// data-vertical variants come from its own stylesheet, which this system does not use.
// `style` is left out of the props: products render under a nonce-only CSP that blocks style attributes.
function Separator({ className, orientation = "horizontal", ...props }: Omit<SeparatorPrimitive.Props, "style">) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      className={cn(
        "shrink-0 bg-border data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-px data-[orientation=vertical]:self-stretch",
        className
      )}
      {...props}
    />
  )
}

export { Separator }
