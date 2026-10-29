// Trusted keyboard and pointer input for play functions. Under the Vitest browser projects the alias
// `#trusted-events` points at trusted-events.vitest.ts instead: vitest/browser's userEvent, which
// Playwright drives, so the browser's own behaviour runs (a dialog closing on Escape or on a click
// outside it, which synthetic events cannot trigger). In Storybook's UI and in server rendering there is
// no such driver, and this is null: play functions skip those steps there.
import type { userEvent } from "vitest/browser"

export const trustedUserEvent: typeof userEvent | null = null
