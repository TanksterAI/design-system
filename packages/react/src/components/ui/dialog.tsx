"use client"

import * as React from "react"
import { XIcon } from "lucide-react"

import { cn } from "../../lib/utils.ts"
import { Button } from "./button.tsx"

// shadcn/ui's Dialog structure (Dialog, DialogTrigger, DialogContent, DialogHeader, DialogFooter,
// DialogTitle, DialogDescription, DialogClose), built on the native <dialog> element rather than Base
// UI's. Base UI's Dialog portals into <body> and renders its focus guards with inline styles, which a
// nonce-only CSP blocks, and renders nothing on the server. The native element is in the server
// markup, opens and closes without JavaScript through invoker commands (`commandfor` / `command`, in
// every current engine), traps focus, closes on Escape, sits in the top layer and returns focus to
// its trigger. Products that need to open it from code pass `open` and `onOpenChange`.
//
// Every Dialog needs an `id` that is unique on the page: the trigger finds its dialog by it
// (`commandfor`), and React's useId restarts in every root and every renderToString, so a generated
// id would repeat across islands and copied recipes.
//
// A dialog that confirms an action keeps the two outcomes apart without JavaScript: the safe choice
// is a DialogClose with autoFocus (it only closes), and the action is a real submit button in a
// <form method="post"> inside DialogContent, so a page that never hydrates still does the right thing.

type DialogState = {
  id: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

const DialogContext = React.createContext<DialogState | null>(null)

function useDialog(part: string): DialogState {
  const state = React.useContext(DialogContext)
  if (!state) throw new Error(`<${part}> must be inside <Dialog>`)
  return state
}

/** Invoker-command attributes, which React passes through in lower case and does not yet type. */
function command(id: string, action: "show-modal" | "close") {
  return { commandfor: id, command: action } as React.ButtonHTMLAttributes<HTMLButtonElement>
}

function Dialog({
  id,
  open,
  onOpenChange,
  children,
}: {
  /**
   * The dialog element's id, unique on the page. The trigger opens the dialog by it, and the title and
   * description get `${id}-title` and `${id}-description`.
   */
  id: string
  /** Controlled open state (client only). Without it the dialog opens and closes through its buttons. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children?: React.ReactNode
}) {
  const value = React.useMemo(() => ({ id, open, onOpenChange }), [id, open, onOpenChange])
  return <DialogContext.Provider value={value}>{children}</DialogContext.Provider>
}

function DialogTrigger({ variant = "outline", ...props }: React.ComponentProps<typeof Button>) {
  const { id } = useDialog("DialogTrigger")
  return <Button data-slot="dialog-trigger" type="button" variant={variant} aria-haspopup="dialog" {...command(id, "show-modal")} {...props} />
}

function DialogClose({ variant = "outline", ...props }: React.ComponentProps<typeof Button>) {
  const { id } = useDialog("DialogClose")
  // type="button": inside a dialog's form it closes the dialog and never submits.
  return <Button data-slot="dialog-close" type="button" variant={variant} {...command(id, "close")} {...props} />
}

/** Whether a DialogDescription is among these children, so aria-describedby never points at nothing. */
function containsDescription(node: React.ReactNode): boolean {
  let found = false
  React.Children.forEach(node, (child) => {
    if (found || !React.isValidElement(child)) return
    found = child.type === DialogDescription || containsDescription((child.props as { children?: React.ReactNode }).children)
  })
  return found
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  closeLabel = "Close",
  onClose,
  ...props
}: Omit<React.ComponentProps<"dialog">, "id" | "open"> & {
  /** A close button in the corner. Keep it unless the footer already has a way out. */
  showCloseButton?: boolean
  closeLabel?: string
}) {
  const { id, open, onOpenChange } = useDialog("DialogContent")
  const ref = React.useRef<HTMLDialogElement>(null)

  // Controlled mode only: follow `open`. Uncontrolled dialogs never need this effect.
  React.useEffect(() => {
    const dialog = ref.current
    if (!dialog || open === undefined) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      id={id}
      data-slot="dialog-content"
      aria-labelledby={`${id}-title`}
      aria-describedby={containsDescription(children) ? `${id}-description` : undefined}
      closedby="any"
      onClose={(event) => {
        onClose?.(event)
        onOpenChange?.(false)
      }}
      className={cn(
        "glass fixed inset-0 m-auto h-fit max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-md gap-4 overflow-auto rounded-2xl p-6 text-sm text-popover-foreground",
        "opacity-0 transition-[opacity,translate,display,overlay] transition-discrete duration-200 ease-out translate-y-2",
        "open:grid open:translate-y-0 open:opacity-100 starting:open:translate-y-2 starting:open:opacity-0",
        "backdrop:bg-[color-mix(in_oklab,var(--background),transparent_30%)] backdrop:backdrop-blur-[3px]",
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton ? (
        <DialogClose variant="ghost" size="icon-sm" aria-label={closeLabel} className="absolute end-3 top-3">
          <XIcon />
        </DialogClose>
      ) : null}
    </dialog>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dialog-header" className={cn("flex flex-col gap-1.5 pe-8 text-start", className)} {...props} />
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)}
      {...props}
    />
  )
}

function DialogTitle({ className, ...props }: Omit<React.ComponentProps<"h2">, "id">) {
  const { id } = useDialog("DialogTitle")
  return (
    <h2
      id={`${id}-title`}
      data-slot="dialog-title"
      className={cn("m-0 text-base leading-snug font-semibold", className)}
      {...props}
    />
  )
}

function DialogDescription({ className, ...props }: Omit<React.ComponentProps<"p">, "id">) {
  const { id } = useDialog("DialogDescription")
  return (
    <p
      id={`${id}-description`}
      data-slot="dialog-description"
      className={cn("m-0 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription, DialogClose }
