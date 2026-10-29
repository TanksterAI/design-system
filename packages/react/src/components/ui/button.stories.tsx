import type { Meta, StoryObj } from "@storybook/react-vite"
import { RefreshCwIcon, ArrowRightIcon } from "lucide-react"
import { expect, fn, userEvent, waitFor, within } from "storybook/test"

import { Button } from "./button"

const meta = {
  title: "Components/Button",
  component: Button,
  tags: ["autodocs"],
  args: { children: "Sync now", onClick: fn() },
  argTypes: {
    variant: { control: "select", options: ["default", "secondary", "outline", "ghost", "destructive", "destructive-solid", "link"] },
    size: { control: "select", options: ["xs", "sm", "default", "lg", "icon", "icon-xs", "icon-sm", "icon-lg"] },
  },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Sync now" }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button>Allow</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="outline">Deny</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="destructive">Unpair</Button>
      <Button variant="destructive-solid">Delete</Button>
      <Button variant="link">Open settings</Button>
    </div>
  ),
  play: async ({ canvasElement }) => {
    // Forced colours drop the box-shadow focus ring: only the focused button may carry an outline.
    if (!window.matchMedia("(forced-colors: active)").matches) return
    const [first, second] = within(canvasElement).getAllByRole("button")
    await userEvent.tab()
    await waitFor(() => expect(first).toHaveFocus())
    await expect(getComputedStyle(first).outlineStyle).toBe("solid")
    await expect(getComputedStyle(second).outlineStyle).toBe("none")
  },
}

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="xs">Extra small</Button>
      <Button size="sm">Small</Button>
      <Button>Default</Button>
      <Button size="lg">Large</Button>
      <Button size="icon" aria-label="Refresh">
        <RefreshCwIcon />
      </Button>
    </div>
  ),
}

export const WithIcon: Story = {
  render: () => (
    <Button>
      Continue
      <ArrowRightIcon data-icon="inline-end" />
    </Button>
  ),
}

export const Disabled: Story = {
  args: { disabled: true },
}
