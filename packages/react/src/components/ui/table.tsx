import * as React from "react"
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react"

import { cn } from "../../lib/utils.ts"

/**
 * A data table (a queue, campaigns, posts). Follows shadcn/ui's Base UI table, with one addition: the
 * container is a named region that takes focus, so a table wider than the screen can be scrolled
 * sideways from the keyboard (axe's scrollable-region-focusable) and the layout gate lets its cells
 * run past the edge inside it. `label` names that region; give the table a `TableCaption` too.
 * A sortable column gives its `TableHead` a `sortHref` and its `sort` state; sorting is the page's.
 */
function Table({ className, label, ...props }: Omit<React.ComponentProps<"table">, "style"> & { label: string }) {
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

function TableHeader({ className, ...props }: Omit<React.ComponentProps<"thead">, "style">) {
  return <thead data-slot="table-header" className={cn("[&_tr]:border-b [&_tr]:border-border", className)} {...props} />
}

function TableBody({ className, ...props }: Omit<React.ComponentProps<"tbody">, "style">) {
  return <tbody data-slot="table-body" className={cn("[&_tr:last-child]:border-0", className)} {...props} />
}

function TableFooter({ className, ...props }: Omit<React.ComponentProps<"tfoot">, "style">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn("border-t border-border font-medium [&>tr]:last:border-b-0", className)}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: Omit<React.ComponentProps<"tr">, "style">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b border-border transition-colors duration-feedback hover:bg-[color-mix(in_oklab,var(--foreground),transparent_96%)] data-[state=selected]:bg-[color-mix(in_oklab,var(--primary),transparent_90%)]",
        className,
      )}
      {...props}
    />
  )
}

const SORT_ICON = { ascending: ArrowUpIcon, descending: ArrowDownIcon, none: ChevronsUpDownIcon } as const

/**
 * A column header. Give `sortHref` to make it sortable: the header becomes a link to that sort
 * (underlined at rest, with a direction glyph hidden from assistive technology), and `sort` sets
 * its `aria-sort`, which is what a screen reader announces. The page does the sorting.
 */
function TableHead({
  className,
  sort,
  sortHref,
  children,
  ...props
}: Omit<React.ComponentProps<"th">, "style"> & { sort?: "ascending" | "descending" | "none"; sortHref?: string }) {
  const Icon = sortHref ? SORT_ICON[sort ?? "none"] : null
  return (
    <th
      data-slot="table-head"
      aria-sort={sortHref ? (sort ?? "none") : undefined}
      className={cn("h-10 px-3 text-start align-middle text-xs font-medium tracking-widest whitespace-nowrap text-muted-foreground uppercase", className)}
      {...props}
    >
      {sortHref ? (
        <a
          data-slot="table-sort"
          href={sortHref}
          className="inline-flex min-h-6 items-center gap-1 rounded-sm underline decoration-dotted underline-offset-4 outline-none hover:text-foreground hover:decoration-solid focus-visible:ring-3 focus-visible:ring-[color-mix(in_oklab,var(--ring),transparent_60%)]"
        >
          {children}
          {Icon ? <Icon aria-hidden="true" className="size-3.5 shrink-0" /> : null}
        </a>
      ) : (
        children
      )}
    </th>
  )
}

function TableCell({ className, ...props }: Omit<React.ComponentProps<"td">, "style">) {
  return <td data-slot="table-cell" className={cn("px-3 py-2.5 align-middle whitespace-nowrap", className)} {...props} />
}

function TableCaption({ className, ...props }: Omit<React.ComponentProps<"caption">, "style">) {
  return <caption data-slot="table-caption" className={cn("px-3 py-2.5 text-start text-sm text-muted-foreground", className)} {...props} />
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption }
