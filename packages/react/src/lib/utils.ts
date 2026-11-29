import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

/** shadcn/ui's class combiner: clsx for conditions, tailwind-merge so later utilities win. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Whether a short label has something to show: text that is not blank, or a number (0 too). */
export function hasText(value: string | number | undefined): value is string | number {
  return typeof value === "number" || (typeof value === "string" && value.trim() !== "")
}
