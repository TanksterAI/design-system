import * as React from "react"

import { cn } from "../../lib/utils.ts"

/**
 * A data table (a queue, campaigns, posts). Follows shadcn/ui's Base UI table, with one addition: the
 * container is a named region that takes focus, so a table wider than the screen can be scrolled
 * sideways from the keyboard (axe's scrollable-region-focusable) and the layout gate lets its cells
 * run past the edge inside it. `label` names that region; give the table a `TableCaption` too.
 * A sortable column puts a link in its `TableHead` and sets `aria-sort` on it: sorting is the page's.
 */
function Table({ className, label, ...props }: React.ComponentProps<"table"> & { label: string }) {
  return (
    <div
      data-slot="table-container"
      role="region"
      aria-label={label}
      tabIndex={0}
      className="glass-inset relative w-full overflow-x-auto rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-[color-mix(in_oklab,var(--ring),transparent_60%)]"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom border-collapse text-sm tabular-nums", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn("[&_tr]:border-b [&_tr]:border-border", className)} {...props} />
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" className={cn("[&_tr:last-child]:border-0", className)} {...props} />
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn("border-t border-border font-medium [&>tr]:last:border-b-0", className)}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b border-border transition-colors duration-150 hover:bg-[color-mix(in_oklab,var(--foreground),transparent_96%)] aria-selected:bg-[color-mix(in_oklab,var(--primary),transparent_90%)]",
        className,
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-3 text-start align-middle text-xs font-medium tracking-widest whitespace-nowrap text-muted-foreground uppercase [&_a]:inline-flex [&_a]:min-h-6 [&_a]:items-center [&_a]:gap-1 [&_a]:underline-offset-4 [&_a:hover]:underline",
        className,
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return <td data-slot="table-cell" className={cn("px-3 py-2.5 align-middle whitespace-nowrap", className)} {...props} />
}

function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return <caption data-slot="table-caption" className={cn("px-3 py-2.5 text-start text-sm text-muted-foreground", className)} {...props} />
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption }
