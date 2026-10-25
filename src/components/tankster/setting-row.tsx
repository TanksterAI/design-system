"use client"

import * as React from "react"

import { cn } from "../../lib/utils"
import { Switch } from "../ui/switch"

/** A recessed group of setting rows. */
function SettingGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="setting-group"
      className={cn("glass-inset flex flex-col divide-y divide-border overflow-hidden rounded-xl", className)}
      {...props}
    />
  )
}

/**
 * A labelled switch with a description: the whole row is the label, the description is announced
 * with the switch (aria-describedby), and the row keeps a 44 px target.
 */
function SettingRow({
  className,
  label,
  description,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  ...props
}: Omit<React.ComponentProps<"label">, "onChange"> & {
  label: React.ReactNode
  description?: React.ReactNode
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
}) {
  const id = React.useId()
  return (
    <label
      data-slot="setting-row"
      data-disabled={disabled}
      className={cn("flex min-h-11 cursor-pointer items-center gap-4 px-4 py-3 data-[disabled=true]:cursor-not-allowed", className)}
      {...props}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        {description ? (
          <span id={`${id}-description`} className="text-xs text-muted-foreground">
            {description}
          </span>
        ) : null}
      </span>
      <Switch
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-describedby={description ? `${id}-description` : undefined}
      />
    </label>
  )
}

export { SettingGroup, SettingRow }
