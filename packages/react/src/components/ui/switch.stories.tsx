import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent, waitFor, within } from "storybook/test"

import { Label } from "./label"
import { Switch } from "./switch"

const meta = {
  title: "Components/Switch",
  component: Switch,
  tags: ["autodocs"],
  args: { onCheckedChange: fn() },
} satisfies Meta<typeof Switch>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Where the thumb sits inside its track, in px from the track's left edge. Measured against the track,
 * never the viewport: the story is centred, so the whole switch moves sideways when the web font
 * replaces the fallback and the label's width changes, and that is not the thumb travelling.
 */
function thumbOffset(toggle: HTMLElement) {
  const part = (slot: string) => toggle.parentElement!.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!
  return part("switch-thumb").getBoundingClientRect().left - part("switch-track").getBoundingClientRect().left
}

export const Labelled: Story = {
  render: (args) => (
    <Label className="gap-3">
      <Switch {...args} />
      Relay in this browser
    </Label>
  ),
  play: async ({ args, canvasElement }) => {
    const toggle = within(canvasElement).getByRole("switch", { name: "Relay in this browser" })
    const start = thumbOffset(toggle)
    await expect(toggle).not.toBeChecked()
    await userEvent.click(toggle)
    await expect(toggle).toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenCalledWith(true)
    // The thumb travels towards the end of the line: right in left-to-right text.
    await waitFor(() => expect(thumbOffset(toggle)).toBeGreaterThan(start + 15))
    await userEvent.keyboard(" ")
    await expect(toggle).not.toBeChecked()
  },
}

export const RightToLeft: Story = {
  render: (args) => (
    <div dir="rtl">
      <Label className="gap-3">
        <Switch {...args} />
        Relay in this browser
      </Label>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByRole("switch", { name: "Relay in this browser" })
    const start = thumbOffset(toggle)
    await userEvent.click(toggle)
    await expect(toggle).toBeChecked()
    // In right-to-left text the thumb starts on the right and travels left.
    await waitFor(() => expect(thumbOffset(toggle)).toBeLessThan(start - 15))
  },
}

export const States: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <Label className="gap-3">
        <Switch defaultChecked /> On
      </Label>
      <Label className="gap-3">
        <Switch /> Off
      </Label>
      <Label className="gap-3">
        <Switch size="sm" defaultChecked /> Small
      </Label>
      <Label className="gap-3">
        <Switch disabled /> Disabled
      </Label>
    </div>
  ),
}
