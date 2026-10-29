import { cn } from "../../lib/utils.ts"

/** A recessed list of facts, each an icon, a strong line and a quieter one (a consent page's facts). */
function FactList({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="fact-list"
      className={cn("glass-inset m-0 flex list-none flex-col divide-y divide-border overflow-hidden rounded-xl p-0", className)}
      {...props}
    />
  )
}

/**
 * One fact. `tone="warning"` swaps the icon colour and lifts the detail to full text colour, so a
 * warning never hides in muted grey; give a warning a warning icon, never a "verified" one.
 */
function FactItem({
  className,
  icon,
  title,
  tone = "default",
  children,
  ...props
}: Omit<React.ComponentProps<"li">, "title"> & {
  icon?: React.ReactNode
  title: React.ReactNode
  tone?: "default" | "warning"
}) {
  return (
    <li
      data-slot="fact-item"
      data-tone={tone}
      className={cn("group/fact grid grid-cols-[1.25rem_1fr] items-start gap-3 px-4 py-3", className)}
      {...props}
    >
      <span aria-hidden="true" className="mt-0.5 text-brand-text group-data-[tone=warning]/fact:text-warning [&_svg]:size-[1.125rem]">
        {icon}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <strong className="text-sm font-semibold [overflow-wrap:anywhere]">{title}</strong>
        {children ? (
          <span className="text-xs text-muted-foreground group-data-[tone=warning]/fact:text-foreground">{children}</span>
        ) : null}
      </span>
    </li>
  )
}

export { FactList, FactItem }
