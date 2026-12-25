import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"

import { Segmented, SegmentedOption } from "./segmented"

const meta = {
  title: "Components/Segmented",
  component: Segmented,
  tags: ["autodocs"],
  args: { legend: "Show products for" },
} satisfies Meta<typeof Segmented>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: (args) => (
    <Segmented {...args}>
      <SegmentedOption name="for" value="all" defaultChecked>
        Everyone
      </SegmentedOption>
      <SegmentedOption name="for" value="builders">
        Builders
      </SegmentedOption>
      <SegmentedOption name="for" value="owners">
        Owners
      </SegmentedOption>
    </Segmented>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const group = canvas.getByRole("group", { name: "Show products for" })
    await expect(group).toBeVisible()
    const all = canvas.getByRole("radio", { name: "Everyone" })
    const builders = canvas.getByRole("radio", { name: "Builders" })
    await expect(all).toBeChecked()
    await userEvent.click(builders)
    await expect(builders).toBeChecked()
    await expect(all).not.toBeChecked()
    // Arrow keys move through a radio group.
    await userEvent.keyboard("{ArrowRight}")
    await expect(canvas.getByRole("radio", { name: "Owners" })).toBeChecked()
  },
}

// A choice that is part of the page: the surface level of the glass scale, which never blurs.
export const Surface: Story = {
  args: { level: "surface" },
  render: Default.render,
  play: async (context) => {
    const group = within(context.canvasElement).getByRole("group", { name: "Show products for" })
    await expect(getComputedStyle(group).backdropFilter).toBe("none")
    await Default.play?.(context)
  },
}

export const Disabled: Story = {
  render: (args) => (
    <Segmented {...args}>
      <SegmentedOption name="plan" value="a" defaultChecked>
        Free
      </SegmentedOption>
      <SegmentedOption name="plan" value="b" disabled>
        Not yet
      </SegmentedOption>
    </Segmented>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("radio", { name: "Not yet" })).toBeDisabled()
  },
}
