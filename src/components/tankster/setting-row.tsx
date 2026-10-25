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
 * A labelled switch with a description. The whole row is clickable (it is the label), the switch is
 * named by the label text alone and described by the description, and the row keeps a 44 px target.
 * Renders the same on the server, so it works on pages without JavaScript and submits with a form.
 */
function SettingRow({
  className,
  label,
  description,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  name,
  value,
  required,
  ...props
}: Omit<React.ComponentProps<"label">, "onChange"> & {
  label: React.ReactNode
  description?: React.ReactNode
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  name?: string
  value?: string
  required?: boolean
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
        <span id={`${id}-label`} className="text-sm font-medium">
          {label}
        </span>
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
        readOnly={checked !== undefined && !onCheckedChange ? true : undefined}
        disabled={disabled}
        name={name}
        value={value}
        required={required}
        // Without these the wrapping label would name the switch with the description as well.
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-description` : undefined}
      />
    </label>
  )
}

export { SettingGroup, SettingRow }
