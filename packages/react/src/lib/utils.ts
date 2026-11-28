import { clsx, type ClassValue } from "clsx"
import * as React from "react"
import { twMerge } from "tailwind-merge"

/** shadcn/ui's class combiner: clsx for conditions, tailwind-merge so later utilities win. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Whether a node puts something on the page: text that is not blank, a number (0 too) or an element.
 * Nothing, booleans, blank strings and lists of those do not. Used where an empty part would leave a
 * state to colour alone (a timeline's status) or draw an empty pill (a nav badge).
 */
export function rendersSomething(node: React.ReactNode): boolean {
  return React.Children.toArray(node).some((child) => (typeof child === "string" ? child.trim() !== "" : true))
}
