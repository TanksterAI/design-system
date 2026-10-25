import type { Meta, StoryObj } from "@storybook/react-vite"

import { Badge } from "./badge"
import { Button } from "./button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card"

const meta = {
  title: "Components/Card",
  component: Card,
  tags: ["autodocs"],
  // A card is its own glass surface.
  parameters: { surface: "none" },
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

export const Glass: Story = {
  render: () => (
    <Card className="w-[380px]">
      <CardHeader>
        <CardTitle>Always-on browser</CardTitle>
        <CardDescription>Paired 3 days ago · Hetzner</CardDescription>
        <CardAction>
          <Badge variant="signal">Online</Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <p className="m-0 text-muted-foreground">Reads your AI Mode history and wakes in about a second when Claude asks.</p>
      </CardContent>
      <CardFooter>
        <Button size="sm">Sync now</Button>
        <Button size="sm" variant="ghost">
          Details
        </Button>
      </CardFooter>
    </Card>
  ),
}

export const Small: Story = {
  render: () => (
    <Card size="sm" className="w-[300px]">
      <CardHeader>
        <CardTitle>Small card</CardTitle>
        <CardDescription>Tighter spacing for dense layouts.</CardDescription>
      </CardHeader>
    </Card>
  ),
}
