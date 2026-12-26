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
    // The overlay takes the nearest theme's colours at any depth: a dark dialog on a light page draws the dark ones.
    const glow = (...themes: string[]) => {
      const page = document.body.appendChild(document.createElement("div"))
      let scope = page
      for (const theme of themes) {
        scope = scope.appendChild(document.createElement("div"))
        scope.className = theme
      }
      const overlay = scope.appendChild(document.createElement("div"))
      overlay.dataset.slot = "spark-overlay"
      const value = Number(getComputedStyle(overlay).getPropertyValue("--spark-glow-opacity"))
      page.remove()
      return value
    }
    try {
      await expect(glow("dark")).toBe(0.55)
      await expect(glow("light")).toBe(0.35)
      await expect(glow("light", "dark")).toBe(0.55)
      await expect(glow("dark", "light")).toBe(0.35)
      await expect(glow("dark", "light", "dark")).toBe(0.55)
      await expect(glow("light", "dark", "light")).toBe(0.35)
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
