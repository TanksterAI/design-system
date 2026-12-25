import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { createSpark, type BoltLibrary } from "@tanksterai/css/spark"
import library from "@tanksterai/css/spark/bolts.json"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

// The lightning answering presses (`spark.listen`), by touch, mouse or keyboard. A scrolling finger sends no
// click, so scrolling past a control draws nothing. Nothing is drawn under reduced motion or forced colours.
const meta = {
  title: "Foundations/Lightning",
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const Presses: Story = {
  render: () => (
    <div className="flex w-[340px] flex-col items-start gap-4">
      <div className="flex flex-wrap gap-2">
        <Button>Primary press</Button>
        <Button variant="secondary">Secondary press</Button>
        <Button variant="ghost">Quiet press</Button>
      </div>
      <Collapsible className="w-full">
        <CollapsibleTrigger>What the lightning answers</CollapsibleTrigger>
        <CollapsibleContent>
          <p className="m-0 text-sm text-muted-foreground">Buttons, menu links, disclosures, cells and linked cards.</p>
        </CollapsibleContent>
      </Collapsible>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const stop = createSpark({ bolts: library as BoltLibrary, minGap: 0 }).listen(canvasElement)
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches || matchMedia("(forced-colors: active)").matches
    const lines = () => document.querySelectorAll('[data-slot="spark-overlay"] polyline').length
    const canvas = within(canvasElement)
    try {
      await userEvent.click(canvas.getByRole("button", { name: "Quiet press" }))
      await expect(lines()).toBe(0)
      await userEvent.click(canvas.getByRole("button", { name: "Primary press" }))
      if (still) await expect(lines()).toBe(0)
      else await waitFor(() => expect(lines()).toBeGreaterThan(0))
      // It clears itself away.
      await waitFor(() => expect(lines()).toBe(0))
    } finally {
      stop()
    }
  },
}
