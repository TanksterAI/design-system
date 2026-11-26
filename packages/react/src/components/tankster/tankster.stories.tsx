import type { Meta, StoryObj } from "@storybook/react-vite"
import { ArrowRightIcon, KeyRoundIcon, ShieldCheckIcon, TriangleAlertIcon } from "lucide-react"
import { expect, userEvent, within } from "storybook/test"

import { Button } from "../ui/button"
import { Card, CardContent } from "../ui/card"
import { Actions } from "./actions"
import { CodeDisplay } from "./code-display"
import { FactItem, FactList } from "./fact-list"
import { Mark } from "./mark"
import { SettingGroup, SettingRow } from "./setting-row"
import { StatusIndicator } from "./status-indicator"

const meta = {
  title: "Tankster/Building blocks",
  tags: ["autodocs"],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const Marks: Story = {
  render: () => (
    <div className="flex items-center gap-6">
      <Mark className="size-12" title="Tankster AI" />
      <Mark className="size-12" live={false} title="Tankster AI, offline" />
      <Mark className="size-6" />
    </div>
  ),
}

export const Status: Story = {
  parameters: { surface: "none" },
  render: () => (
    <Card className="w-[340px]">
      <CardContent className="flex flex-col gap-5">
        <StatusIndicator tone="live" title="Online" detail="Instant wake-up on · syncing on in Claude" />
        <StatusIndicator tone="success" title="Done" detail="The action ran at 18:36 UTC." />
        <StatusIndicator tone="idle" title="Paused in this browser" detail="Nothing is read or controlled here." />
        <StatusIndicator tone="warning" title="Google changed its page" detail="Reading is stuck until the relay is updated." />
        <StatusIndicator tone="danger" title="Signed out of Google" detail="Sign in again in this browser." />
      </CardContent>
    </Card>
  ),
}

export const ActionRow: Story = {
  name: "Actions",
  render: () => (
    <div className="flex w-[300px] flex-col gap-6">
      <Actions>
        <Button size="lg">Use the free calculators</Button>
        <Button size="lg" variant="secondary">
          Read the rules
        </Button>
      </Actions>
      <Actions justify="end">
        <Button>Save</Button>
        <Button variant="outline">Cancel</Button>
      </Actions>
    </div>
  ),
  // In a 300 px column the first row wraps: the two buttons are on separate lines and still apart.
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const first = canvas.getByRole("button", { name: "Use the free calculators" }).getBoundingClientRect()
    const second = canvas.getByRole("button", { name: "Read the rules" }).getBoundingClientRect()
    await expect(second.top).toBeGreaterThanOrEqual(first.bottom + 8)
    const cancel = canvas.getByRole("button", { name: "Cancel" }).getBoundingClientRect()
    const save = canvas.getByRole("button", { name: "Save" }).getBoundingClientRect()
    await expect(cancel.left).toBeGreaterThanOrEqual(save.right + 8)
    // The primary comes first in the source, so it is first in the focus order.
    await expect([...canvasElement.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Use the free calculators", "Read the rules", "Save", "Cancel"])
  },
}

export const Facts: Story = {
  render: () => (
    <FactList className="w-[380px]">
      <FactItem tone="warning" icon={<TriangleAlertIcon />} title="This app registered itself">
        Its name is not verified: anyone can call an app Claude.
      </FactItem>
      <FactItem icon={<ArrowRightIcon />} title="Access goes to claude.ai">
        The sign-in result goes only to this allowlisted address.
      </FactItem>
      <FactItem icon={<KeyRoundIcon />} title="Google sign-in comes next">
        Only the owner's account is accepted.
      </FactItem>
    </FactList>
  ),
}

export const VerifiedPublisher: Story = {
  render: () => (
    <FactList className="w-[380px]">
      <FactItem icon={<ShieldCheckIcon />} title="Published by claude.ai">
        Its details come from a document on that site.
      </FactItem>
    </FactList>
  ),
}

export const PairingCode: Story = {
  render: () => <CodeDisplay className="w-[320px]" label="Pairing code" code="K7QM4R2X" />,
}

export const Settings: Story = {
  render: () => (
    <SettingGroup className="w-[340px]">
      <SettingRow label="Relay in this browser" description="Pauses reading and remote control here" defaultChecked />
      <SettingRow label="Read sources" description="AI Mode · read 2 min ago · 13 threads" defaultChecked />
      <SettingRow label="Let Claude control this browser" description="Asks on your phone before risky actions" />
    </SettingGroup>
  ),
  play: async ({ canvasElement }) => {
    // Named by the label alone and described by the description: neither is announced twice.
    const control = within(canvasElement).getByRole("switch", { name: "Let Claude control this browser" })
    await expect(control).toHaveAccessibleDescription("Asks on your phone before risky actions")
    await userEvent.click(control)
    await expect(control).toBeChecked()
  },
}
