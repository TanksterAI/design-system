import type { Meta, StoryObj } from "@storybook/react-vite"
import { InboxIcon } from "lucide-react"
import { expect, within } from "storybook/test"

import { Button } from "./button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "./empty"

const meta = {
  title: "Components/Empty",
  component: Empty,
  tags: ["autodocs"],
} satisfies Meta<typeof Empty>

export default meta
type Story = StoryObj<typeof meta>

export const NothingWaiting: Story = {
  render: () => (
    <Empty className="w-[380px] max-w-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <InboxIcon />
        </EmptyMedia>
        <EmptyTitle>Nothing is waiting for you</EmptyTitle>
        <EmptyDescription>When the factory needs a yes, it shows up here and on your phone.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline">See what it did today</Button>
      </EmptyContent>
    </Empty>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.getByText("Nothing is waiting for you")).toBeVisible()
    await expect(c.getByRole("button", { name: "See what it did today" })).toBeVisible()
    await expect(canvasElement.querySelector('[data-slot="empty-icon"]')).toHaveAttribute("aria-hidden", "true")
  },
}
