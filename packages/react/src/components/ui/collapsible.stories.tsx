import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"

import { trustedUserEvent } from "#trusted-events"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./collapsible"

const meta = {
  title: "Components/Collapsible",
  component: Collapsible,
  tags: ["autodocs"],
} satisfies Meta<typeof Collapsible>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: () => (
    <Collapsible className="w-[340px]">
      <CollapsibleTrigger>What happens to the data</CollapsibleTrigger>
      <CollapsibleContent>
        <p className="m-0 text-sm text-muted-foreground">Nothing leaves this browser until you pair it with Claude.</p>
      </CollapsibleContent>
    </Collapsible>
  ),
  play: async ({ canvasElement }) => {
    const details = canvasElement.querySelector("details")!
    // The summary is the control, named by its text (testing-library gives <summary> no role to find it by).
    const trigger = within(canvasElement).getByText("What happens to the data").closest("summary")!
    await expect(trigger).toHaveAttribute("data-slot", "collapsible-trigger")
    await expect(trigger).toHaveAccessibleName("What happens to the data")
    await expect(details.open).toBe(false)
    // The browser opens and closes it: no JavaScript of ours.
    await userEvent.click(trigger)
    await expect(details.open).toBe(true)
    await userEvent.click(trigger)
    await expect(details.open).toBe(false)
    // From the keyboard too, where real input is available.
    if (trustedUserEvent) {
      trigger.focus()
      await trustedUserEvent.keyboard("{Enter}")
      await expect(details.open).toBe(true)
      await trustedUserEvent.keyboard(" ")
      await expect(details.open).toBe(false)
    }
  },
}

export const Open: Story = {
  render: () => (
    <Collapsible defaultOpen className="w-[340px]">
      <CollapsibleTrigger>What happens to the data</CollapsibleTrigger>
      <CollapsibleContent>
        <p className="m-0 text-sm text-muted-foreground">Nothing leaves this browser until you pair it with Claude.</p>
      </CollapsibleContent>
    </Collapsible>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("details")!.open).toBe(true)
  },
}
