import * as React from "react"

import { cn } from "../../lib/utils.ts"
import { Label } from "./label.tsx"

// shadcn/ui's Field (Base UI registry): a labelled control with a description and an error. Mark the
// field `invalid` and give the control aria-invalid and aria-describedby pointing at the error's id:
// the label and the control's edge turn destructive, and the error is announced. The error message
// says what went wrong in words, so it never relies on colour.
function Field({
  className,
  orientation = "vertical",
  invalid,
  ...props
}: React.ComponentProps<"div"> & { orientation?: "vertical" | "horizontal"; invalid?: boolean }) {
  return (
    <div
      role="group"
      data-slot="field"
      data-orientation={orientation}
      data-invalid={invalid ? "true" : undefined}
      className={cn(
        "group/field flex w-full gap-2",
        "data-[orientation=vertical]:flex-col data-[orientation=horizontal]:flex-row data-[orientation=horizontal]:items-center",
        className,
      )}
      {...props}
    />
  )
}

function FieldLabel({ className, ...props }: React.ComponentProps<typeof Label>) {
  return (
    <Label
      data-slot="field-label"
      className={cn("group-data-[invalid=true]/field:text-destructive", className)}
      {...props}
    />
  )
}

function FieldDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="field-description" className={cn("m-0 text-xs text-muted-foreground", className)} {...props} />
}

/**
 * The field's error. Renders nothing without a message, so it can always be in the markup. `errors`
 * takes the shape form libraries return ({ message }); several distinct messages become a list.
 */
function FieldError({
  className,
  children,
  errors,
  ...props
}: React.ComponentProps<"div"> & { errors?: Array<{ message?: string } | undefined> }) {
  const messages = [...new Set((errors ?? []).map((e) => e?.message).filter((m): m is string => !!m))]
  const content =
    children ??
    (messages.length > 1 ? (
      <ul className="m-0 flex list-disc flex-col gap-1 ps-4">
        {messages.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    ) : (
      messages[0]
    ))
  if (!content) return null
  return (
    <div role="alert" data-slot="field-error" className={cn("text-xs font-medium text-destructive", className)} {...props}>
      {content}
    </div>
  )
}

export { Field, FieldLabel, FieldDescription, FieldError }
