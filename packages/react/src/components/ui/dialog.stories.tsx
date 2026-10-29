import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "./dialog"

const meta = {
  title: "Components/Dialog",
  component: Dialog,
  tags: ["autodocs"],
} satisfies Meta<typeof Dialog>

export default meta
type Story = StoryObj<typeof meta>

function ConfirmUnpair() {
  return (
    <Dialog>
      <DialogTrigger variant="destructive">Unpair</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Unpair this browser?</DialogTitle>
          <DialogDescription>
            It stops syncing and can't be controlled until you pair it again. Threads already in Claude stay there.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose size="sm" autoFocus>
            Keep it
          </DialogClose>
          <DialogClose size="sm" variant="destructive-solid">
            Unpair
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export const Confirm: Story = {
  render: () => <ConfirmUnpair />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = canvas.getByRole("button", { name: "Unpair" })
    // Opens with no JavaScript of ours: the trigger is an invoker command on the native dialog.
    await userEvent.click(trigger)
    const dialog = await waitFor(() => within(document.body).getByRole("dialog", { name: "Unpair this browser?" }))
    await expect(dialog).toHaveAccessibleDescription(/stops syncing/)
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Keep it" })).toHaveFocus())
    // The cancel button closes it, and focus returns to the trigger.
    await userEvent.click(within(dialog).getByRole("button", { name: "Keep it" }))
    await waitFor(() => expect(dialog).not.toBeVisible())
    await waitFor(() => expect(trigger).toHaveFocus())
    // So does the close button in the corner. (Escape and a click outside are the browser's own
    // dialog behaviour, which synthetic events cannot drive.)
    await userEvent.click(trigger)
    await waitFor(() => expect(dialog).toBeVisible())
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }))
    await waitFor(() => expect(dialog).not.toBeVisible())
    await waitFor(() => expect(trigger).toHaveFocus())
  },
}

export const Open: Story = {
  render: () => <ConfirmUnpair />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Unpair" }))
    const dialog = await waitFor(() => within(document.body).getByRole("dialog", { name: "Unpair this browser?" }))
    await waitFor(() => expect(dialog).toBeVisible())
    // Under forced colours the focus ring is a system-colour outline, and only the focused button has one.
    if (window.matchMedia("(forced-colors: active)").matches) {
      const [keep, unpair] = within(dialog).getAllByRole("button").filter((b) => b.textContent === "Keep it" || b.textContent === "Unpair")
      await waitFor(() => expect(keep).toHaveFocus())
      await expect(getComputedStyle(keep).outlineStyle).toBe("solid")
      await expect(getComputedStyle(unpair).outlineStyle).toBe("none")
    }
  },
}
