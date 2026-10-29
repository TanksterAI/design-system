import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { Button } from "./button"
import { Card, CardContent, CardHeader, CardTitle } from "./card"
import { Field, FieldDescription, FieldError, FieldLabel } from "./field"
import { Input } from "./input"
import { Kbd } from "./kbd"
import { Label } from "./label"
import { Separator } from "./separator"
import { Skeleton } from "./skeleton"
import { Spinner } from "./spinner"

const meta = {
  title: "Components/Form and primitives",
  tags: ["autodocs"],
  // Each story is a card, its own surface.
  parameters: { surface: "none" },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const InputWithLabel: Story = {
  render: () => (
    <Card className="w-[380px]">
      <CardHeader>
        <CardTitle>Connection</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="endpoint">Relay Worker URL</Label>
          <Input id="endpoint" type="url" placeholder="https://browser-relay.example.workers.dev" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Name for this relay</Label>
          <Input id="name" defaultValue="Always-on browser (Hetzner)" aria-invalid="false" />
        </div>
        <Button className="self-start">Save</Button>
      </CardContent>
    </Card>
  ),
}

export const Primitives: Story = {
  render: () => (
    <Card className="w-[380px]">
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center gap-2 text-sm">
          <Spinner /> Waiting for approval
        </div>
        <Separator />
        <p className="m-0 text-sm text-muted-foreground">
          Press <Kbd>Ctrl</Kbd> <Kbd>K</Kbd> to search
        </p>
        <Separator />
        <div className="flex flex-col gap-2" aria-hidden="true">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </CardContent>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    // Separators must actually paint: a 1 px line across the card.
    for (const separator of canvasElement.querySelectorAll<HTMLElement>('[data-slot="separator"]')) {
      const box = separator.getBoundingClientRect()
      await expect(box.height).toBe(1)
      await expect(box.width).toBeGreaterThan(100)
    }
  },
}

export const FieldStates: Story = {
  render: () => (
    <Card className="w-[380px]">
      <CardContent className="flex flex-col gap-5">
        <Field>
          <FieldLabel htmlFor="relay-url">Relay Worker URL</FieldLabel>
          <Input id="relay-url" type="url" defaultValue="https://browser-relay.example.workers.dev" aria-describedby="relay-url-help" />
          <FieldDescription id="relay-url-help">The address of your private relay Worker.</FieldDescription>
        </Field>
        <Field invalid>
          <FieldLabel htmlFor="relay-name">Name for this relay</FieldLabel>
          <Input id="relay-name" defaultValue="" aria-invalid="true" aria-describedby="relay-name-error" />
          <FieldError id="relay-name-error">Give this relay a name, so you can tell it apart in Claude.</FieldError>
        </Field>
        <Field invalid>
          <FieldLabel htmlFor="relay-code">Pairing code</FieldLabel>
          <Input id="relay-code" defaultValue="K7QM" aria-invalid="true" aria-describedby="relay-code-error" />
          <FieldError id="relay-code-error" errors={[{ message: "The code has 8 characters." }, { message: "Use letters and digits only." }]} />
        </Field>
        <FieldError />
      </CardContent>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const name = canvas.getByRole("textbox", { name: "Name for this relay" })
    await expect(name).toBeInvalid()
    await expect(name).toHaveAccessibleDescription("Give this relay a name, so you can tell it apart in Claude.")
    await expect(canvas.getAllByRole("alert")).toHaveLength(2)
    // The error is in words; the edge changes too: its colour, or under forced colours (where the
    // system sets every colour) its width.
    const valid = getComputedStyle(canvas.getByRole("textbox", { name: "Relay Worker URL" }))
    if (window.matchMedia("(forced-colors: active)").matches) {
      await expect(getComputedStyle(name).borderTopWidth).not.toBe(valid.borderTopWidth)
    } else {
      await expect(getComputedStyle(name).borderColor).not.toBe(valid.borderColor)
    }
  },
}
