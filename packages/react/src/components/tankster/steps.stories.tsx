import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { Step, Steps } from "./steps"

const meta = {
  title: "Tankster/Steps",
  component: Steps,
  tags: ["autodocs"],
} satisfies Meta<typeof Steps>

export default meta
type Story = StoryObj<typeof meta>

export const Pairing: Story = {
  render: () => (
    <Steps className="w-[320px]">
      <Step state="done">Copy the message</Step>
      <Step state="current">Send it to Claude in any chat</Step>
      <Step>Sign in with Google when Claude asks</Step>
    </Steps>
  ),
  play: async ({ canvasElement }) => {
    const items = within(canvasElement).getAllByRole("listitem")
    await expect(items).toHaveLength(3)
    // The state is in words and in aria-current, never only in colour.
    await expect(items[0]).toHaveTextContent("Done: Copy the message")
    await expect(items[1]).toHaveAttribute("aria-current", "step")
    await expect(items[2]).not.toHaveAttribute("aria-current")
    // The list numbers itself.
    const marker = items[2].querySelector('[data-slot="step-marker"]')!
    await expect(getComputedStyle(marker, "::before").content).toBe("counter(step)")
  },
}

// A flow that stopped part-way: the failed step says so in words, and the steps after it stay upcoming.
export const Failed: Story = {
  render: () => (
    <Steps className="w-[320px]" aria-label="Progress">
      <Step state="done">You approved it</Step>
      <Step state="done">Claude picked it up</Step>
      <Step state="failed">The action ran: Coolify answered an error</Step>
    </Steps>
  ),
  play: async ({ canvasElement }) => {
    const items = within(canvasElement).getAllByRole("listitem")
    await expect(items[2]).toHaveTextContent("Failed: The action ran: Coolify answered an error")
    await expect(items[2]).toHaveAttribute("data-state", "failed")
    // A failed step shows a cross, not its number.
    const marker = items[2].querySelector('[data-slot="step-marker"]')!
    await expect(getComputedStyle(marker, "::before").content).toBe("none")
  },
}
