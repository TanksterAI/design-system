import * as React from "react"
import { CopyIcon } from "lucide-react"

import { cn } from "../../lib/utils.ts"
import { Button } from "../ui/button.tsx"

// The exact request behind an approval, for the collapsed request details (rule 15): a code block that
// pretty-prints JSON and wraps every line (never a sideways scroll on a phone), long IDs shortened in
// the middle with the whole ID one tap from the clipboard, and headers in a table.

/**
 * What CodeBlock shortens in JSON: only strings shaped like IDs, never names or hosts (a hostname or a
 * display name is part of what the owner checks): an OCID, a hex digest of 32 or more characters, or a
 * UUID.
 */
const LONG_ID = /^(?:ocid1\.[a-z0-9]+\.[A-Za-z0-9._-]+|[0-9a-f]{32,}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/

/**
 * An ID shortened in the middle, keeping what tells IDs apart: an OCID keeps its kind and its end
 * ("ocid1.instance…ek2q7a"), anything else its first 8 and last `tail` (at least 1) characters. An ID
 * of 24 characters or fewer, or one the shortening would not make shorter, is returned whole.
 */
function shortenId(id: string, tail = 6): string {
  if (id.length <= 24) return id
  const end = Math.max(1, Math.floor(tail) || 1)
  const kind = /^(ocid1\.[a-z0-9]+)\./.exec(id)?.[1]
  const short = `${kind ?? id.slice(0, 8)}\u2026${id.slice(-end)}`
  return short.length < id.length ? short : id
}

/**
 * A long ID, shortened in the middle (shortenId, or `short` when the product shortens it itself), with
 * a copy button. The whole ID is in the markup, and it is what is read out and what a text selection
 * copies (the shortened form is decoration: hidden from assistive technology and not selectable), so
 * copying a request shows the request as it is. The button is `type="button"`, named after the ID it
 * copies: the product's script copies its `data-copy` to the clipboard and says so in its status
 * region (AGENTS.md); the full ID is also the tooltip.
 */
function ShortId({
  className,
  value,
  short,
  copyLabel,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
  value: string
  /** The shortened form, when the product makes it; shortenId(value) otherwise. */
  short?: string
  /** The copy button's name; "Copy <the shortened ID>" by default, so every button on a page says which ID. */
  copyLabel?: string
}) {
  const shown = short ?? shortenId(value)
  return (
    <span data-slot="short-id" className={cn("whitespace-nowrap", className)} {...props}>
      <span aria-hidden="true" title={value} className="select-none">
        {shown}
      </span>
      <span className="sr-only">{value}</span>
      <Button type="button" variant="ghost" size="icon-xs" data-copy={value} aria-label={copyLabel ?? `Copy ${shown}`} className="ms-1 align-middle">
        <CopyIcon />
      </Button>
    </span>
  )
}

/**
 * Pretty JSON with every ID-shaped string replaced by a ShortId. Every JSON string literal is matched,
 * escapes included, so one with a "\n" or "\\" in it does not throw the scan off. A value JSON cannot
 * write (a BigInt, a cycle) is shown as a sentence, never a failed render.
 */
function prettyJson(value: unknown): React.ReactNode[] {
  let text: string
  try {
    text = JSON.stringify(value, null, 2) ?? "null"
  } catch {
    return ["(this value cannot be shown as JSON)"]
  }
  const out: React.ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
    if (!LONG_ID.test(m[1])) continue
    const at = m.index ?? 0
    out.push(text.slice(last, at + 1), <ShortId key={at} value={m[1]} />)
    last = at + m[0].length - 1
  }
  out.push(text.slice(last))
  return out
}

/**
 * A block of code or data. Lines wrap, anywhere if need be, so nothing scrolls sideways. With `json`,
 * the value is pretty-printed (2-space indents) and long IDs in it are shortened (ShortId); otherwise
 * the children are shown exactly as given.
 */
function CodeBlock({
  className,
  json,
  children,
  ...props
}: React.ComponentProps<"pre"> & {
  /** A value to show as pretty-printed JSON, instead of the children. */
  json?: unknown
}) {
  return (
    <pre data-slot="code-block" className={cn("glass-inset m-0 rounded-xl px-4 py-3 font-mono text-xs whitespace-pre-wrap [overflow-wrap:anywhere]", className)} {...props}>
      <code>{json !== undefined ? prettyJson(json) : children}</code>
    </pre>
  )
}

/**
 * Names and values in a two-column table (a request's headers), each cell wrapping anywhere so a long
 * value never widens the page. `caption` says what the table is; the column headings default to
 * Name and Value.
 */
function KeyValueTable({
  className,
  rows,
  caption,
  nameLabel = "Name",
  valueLabel = "Value",
  ...props
}: Omit<React.ComponentProps<"table">, "children"> & {
  rows: [React.ReactNode, React.ReactNode][]
  caption?: React.ReactNode
  nameLabel?: string
  valueLabel?: string
}) {
  return (
    <table data-slot="key-value-table" className={cn("glass-inset w-full table-fixed border-separate border-spacing-0 rounded-xl font-mono text-xs", className)} {...props}>
      {caption ? <caption className="pb-1.5 text-start font-sans text-xs text-muted-foreground">{caption}</caption> : null}
      <thead>
        <tr>
          <th scope="col" className="w-2/5 px-4 py-2 text-start font-normal text-muted-foreground">
            {nameLabel}
          </th>
          <th scope="col" className="px-4 py-2 text-start font-normal text-muted-foreground">
            {valueLabel}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, value], i) => (
          <tr key={i}>
            <th scope="row" className="border-t border-border px-4 py-2 text-start font-normal [overflow-wrap:anywhere]">
              {name}
            </th>
            <td className="border-t border-border px-4 py-2 [overflow-wrap:anywhere]">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export { CodeBlock, KeyValueTable, ShortId, shortenId }
