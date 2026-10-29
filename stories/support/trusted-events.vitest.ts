// See trusted-events.ts. Only the Vitest browser projects resolve `#trusted-events` to this file.
import { userEvent } from "vitest/browser"

export const trustedUserEvent: typeof userEvent | null = userEvent
