import type { Meta, StoryObj } from "@storybook/react-vite"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "./alert"

const meta = {
  title: "Components/Alert",
  component: Alert,
  tags: ["autodocs"],
} satisfies Meta<typeof Alert>

export default meta
type Story = StoryObj<typeof meta>

export const Variants: Story = {
  render: () => (
    <div className="flex w-[420px] flex-col gap-3">
      <Alert role="status">
        <InfoIcon />
        <AlertTitle>Instant wake-up is on</AlertTitle>
        <AlertDescription>Claude reaches this browser in about a second.</AlertDescription>
      </Alert>
      <Alert variant="signal" role="status">
        <CircleCheckIcon />
        <AlertTitle>Paired</AlertTitle>
        <AlertDescription>This browser now syncs with Claude.</AlertDescription>
      </Alert>
      <Alert variant="warning" role="status">
        <TriangleAlertIcon />
        <AlertTitle>Google wants to check it is you</AlertTitle>
        <AlertDescription>Open My Activity in this browser and complete the check.</AlertDescription>
      </Alert>
      <Alert variant="destructive">
        <OctagonXIcon />
        <AlertTitle>Signed out of Google</AlertTitle>
        <AlertDescription>Sign in again in this browser. Threads already synced stay readable.</AlertDescription>
      </Alert>
    </div>
  ),
}
