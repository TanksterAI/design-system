import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { trustedUserEvent } from "#trusted-events"
import { submitInStory } from "../../../../../stories/support/submit-in-story"
import { Button } from "./button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "./dialog"

const meta = {
  title: "Components/Dialog",
  component: Dialog,
  tags: ["autodocs"],
} satisfies Meta<typeof Dialog>

export default meta
type Story = StoryObj<typeof meta>

// A confirm dialog. The safe choice is a DialogClose with autoFocus: it only closes. The action is a
// real submit in a <form method="post">, so a page that copies the recipe and never runs JavaScript
// still unpairs on "Unpair" and does nothing on "Keep it". Each instance has its own id (the docs page
// renders both stories at once); the recipes carry the placeholder {{dialog-id}} instead.
function ConfirmUnpair({ id }: { id: string }) {
  return (
    <Dialog id={id}>
      <DialogTrigger variant="destructive">Unpair</DialogTrigger>
      <DialogContent>
        <form method="post" action="/unpair" className="grid gap-4" onSubmit={submitInStory}>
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
            <Button type="submit" size="sm" variant="destructive-solid" name="intent" value="unpair">
              Unpair
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

async function open(trigger: HTMLElement, dialog?: HTMLElement) {
  await userEvent.click(trigger)
  const opened = dialog ?? (await waitFor(() => within(document.body).getByRole("dialog", { name: "Unpair this browser?" })))
  await waitFor(() => expect(opened).toBeVisible())
  return opened as HTMLDialogElement
}

async function closedBackTo(dialog: HTMLElement, trigger: HTMLElement) {
  await waitFor(() => expect(dialog).not.toBeVisible())
  await waitFor(() => expect(trigger).toHaveFocus())
}

export const Confirm: Story = {
  args: { id: "unpair-confirm" },
  render: () => <ConfirmUnpair id="unpair-confirm" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = canvas.getByRole("button", { name: "Unpair" })
    // Opens with no JavaScript of ours: the trigger is an invoker command on the native dialog.
    const dialog = await open(trigger)
    await expect(dialog).toHaveAccessibleDescription(/stops syncing/)
    const keep = within(dialog).getByRole("button", { name: "Keep it" })
    const unpair = within(dialog).getByRole("button", { name: "Unpair" })
    // Focus starts on the safe choice.
    await waitFor(() => expect(keep).toHaveFocus())
    // The two outcomes are told apart without JavaScript: "Keep it" only closes, "Unpair" posts.
    await expect(keep).toHaveAttribute("type", "button")
    await expect(keep).toHaveAttribute("command", "close")
    await expect(unpair).toHaveAttribute("type", "submit")
    await expect(unpair).not.toHaveAttribute("command")
    await expect(unpair.closest("form")).toHaveAttribute("method", "post")

    // "Keep it" closes it with nothing submitted, and focus returns to the trigger.
    dialog.returnValue = ""
    await userEvent.click(keep)
    await closedBackTo(dialog, trigger)
    await expect(dialog.returnValue).toBe("")

    // So does the close button in the corner.
    await open(trigger, dialog)
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }))
    await closedBackTo(dialog, trigger)

    // Escape and a click outside are the browser's own dialog behaviour, so they need trusted input
    // (available under the Vitest browser projects; see stories/support/trusted-events.ts).
    if (trustedUserEvent) {
      await open(trigger, dialog)
      await trustedUserEvent.keyboard("{Escape}")
      await closedBackTo(dialog, trigger)

      await open(trigger, dialog)
      // Top left of the viewport, on the backdrop (closedby="any"). The point is taken from the page,
      // never from the dialog: while the dialog is still opening its offsetLeft and offsetTop can read
      // 0, which put the click inside the dialog.
      await trustedUserEvent.click(document.documentElement, { position: { x: 4, y: 4 }, force: true })
      await closedBackTo(dialog, trigger)
    }

    // "Unpair" submits the form with its value.
    await open(trigger, dialog)
    await userEvent.click(unpair)
    await waitFor(() => expect(dialog).not.toBeVisible())
    await expect(dialog.returnValue).toBe("unpair")
  },
}

export const Open: Story = {
  args: { id: "unpair-open" },
  render: () => <ConfirmUnpair id="unpair-open" />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "Unpair" })
    // Opened from the keyboard where real input is available, as a keyboard user would: the browser
    // shows focus rings (:focus-visible) after keyboard input, not after a mouse click.
    let dialog: HTMLDialogElement
    if (trustedUserEvent) {
      trigger.focus()
      await trustedUserEvent.keyboard("{Enter}")
      dialog = await waitFor(() => within(document.body).getByRole("dialog", { name: "Unpair this browser?" }) as HTMLDialogElement)
      await waitFor(() => expect(dialog).toBeVisible())
    } else {
      dialog = await open(trigger)
    }
    // Under forced colours the focus ring is a system-colour outline, and only the focused button has one.
    if (window.matchMedia("(forced-colors: active)").matches) {
      const [keep, unpair] = within(dialog).getAllByRole("button").filter((b) => b.textContent === "Keep it" || b.textContent === "Unpair")
      await waitFor(() => expect(keep).toHaveFocus())
      await expect(getComputedStyle(keep).outlineStyle).toBe("solid")
      await expect(getComputedStyle(unpair).outlineStyle).toBe("none")
    }
  },
}
