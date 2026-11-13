import type { Meta, StoryObj } from "@storybook/react-vite"
import { BanIcon, CircleCheckIcon, ClockIcon, CircleXIcon } from "lucide-react"
import { expect, within } from "storybook/test"

import { Outcome } from "./outcome"

const meta = {
  title: "Tankster/Outcome",
  component: Outcome,
  tags: ["autodocs"],
  args: { tone: "success", icon: <CircleCheckIcon />, title: "Approved" },
} satisfies Meta<typeof Outcome>

export default meta
type Story = StoryObj<typeof meta>

// Every way an approval can end. The icon is decoration; the heading carries the outcome.
export const Tones: Story = {
  render: () => (
    <div className="grid w-[640px] grid-cols-2 gap-8">
      <Outcome tone="success" icon={<CircleCheckIcon />} title="Approved">
        Claude carries on by itself. The action runs once.
      </Outcome>
      <Outcome tone="danger" icon={<CircleXIcon />} title="It failed">
        Coolify answered an error. Nothing else was changed.
      </Outcome>
      <Outcome tone="warning" icon={<ClockIcon />} title="Expired">
        Nobody decided within 10 minutes, so nothing ran.
      </Outcome>
      <Outcome tone="neutral" icon={<BanIcon />} title="Declined">
        Nothing will run. Claude has been told.
      </Outcome>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const headings = within(canvasElement).getAllByRole("heading", { level: 2 })
    await expect(headings.map((h) => h.textContent)).toEqual(["Approved", "It failed", "Expired", "Declined"])
    // The icon is hidden from assistive technology: the heading says it all.
    for (const icon of canvasElement.querySelectorAll('[data-slot="outcome-icon"]')) await expect(icon).toHaveAttribute("aria-hidden", "true")
  },
}
