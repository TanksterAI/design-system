import { clsx, type ClassValue } from "clsx"
import * as React from "react"
import { twMerge } from "tailwind-merge"

/** shadcn/ui's class combiner: clsx for conditions, tailwind-merge so later utilities win. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Whether a node puts something on the page: text that is not blank, a number (0 too) or an element.
 * Nothing, booleans, blank strings, and lists or fragments of those do not. Used where an empty part would leave a
 * state to colour alone (a timeline's status) or draw an empty pill (a nav badge).
 */
export function rendersSomething(node: React.ReactNode): boolean {
  return React.Children.toArray(node).some((child) => {
    if (typeof child === "string") return child.trim() !== ""
    // Children.toArray does not open fragments: look inside one, so <>{false}</> is nothing.
    if (React.isValidElement<{ children?: React.ReactNode }>(child) && child.type === React.Fragment) {
      return rendersSomething(child.props.children)
    }
    return true
  })
}
