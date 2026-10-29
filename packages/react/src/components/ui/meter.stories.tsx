import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { Meter } from "./meter"

const meta = {
  title: "Components/Meter",
  component: Meter,
  tags: ["autodocs"],
  args: { value: 64, "aria-label": "Time left on the code" },
} satisfies Meta<typeof Meter>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: (args) => (
    <div className="w-[300px]">
      <Meter {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const meter = within(canvasElement).getByRole("meter", { name: "Time left on the code" })
    await expect(meter).toHaveAttribute("value", "64")
    // The fill follows the value attribute alone: no inline style, so a strict CSP is fine.
    await expect(meter).not.toHaveAttribute("style")
    await expect(meter.getBoundingClientRect().height).toBeGreaterThan(4)
  },
}

export const Tones: Story = {
  render: () => (
    <div className="flex w-[300px] flex-col gap-4">
      {(["primary", "signal", "warning", "destructive"] as const).map((tone, i) => (
        <div key={tone} className="flex flex-col gap-1.5">
          <span id={`meter-${tone}`} className="text-xs text-muted-foreground">
            {tone}
          </span>
          <Meter tone={tone} value={[80, 60, 35, 12][i]} aria-labelledby={`meter-${tone}`} />
        </div>
      ))}
    </div>
  ),
}
