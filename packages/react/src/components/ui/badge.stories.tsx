import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { Badge } from "./badge"

const meta = {
  title: "Components/Badge",
  component: Badge,
  tags: ["autodocs"],
  args: { children: "Ready" },
} satisfies Meta<typeof Badge>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Tones: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Badge>Default</Badge>
      <Badge variant="secondary">Secondary</Badge>
      <Badge variant="outline">Connector</Badge>
      <Badge variant="signal">Ready</Badge>
      <Badge variant="warning">Waiting for Claude</Badge>
      <Badge variant="destructive">No helper</Badge>
    </div>
  ),
}

export const Orbit: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Badge orbit>Waiting for Claude</Badge>
      <Badge variant="signal" orbit>
        Syncing
      </Badge>
      <Badge variant="destructive" orbit>
        Retrying
      </Badge>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const chip = within(canvasElement).getByText("Waiting for Claude")
    await expect(chip).toHaveAttribute("data-orbit")
    // The highlight travels round the edge, and stops for people who ask for less motion.
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    await expect(getComputedStyle(chip).animationIterationCount).toBe(reduced ? "1" : "infinite")
  },
}
