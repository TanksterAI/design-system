import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"

// The glass scale: surface, popover, modal. Blur is reserved for the two levels that sit above the page.
// The ambient glows sit behind the panels, the brightest thing any of them is ever drawn over.
const meta = {
  title: "Foundations/Glass scale",
  parameters: { surface: "none" },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const LEVELS = [
  { id: "surface", utility: "glass-surface", name: "Surface", blur: "none", use: "A panel that is part of the page. No blur." },
  { id: "popover", utility: "glass", name: "Popover", blur: "16px", use: "A menu or floating panel. The default glass." },
  { id: "modal", utility: "glass-modal", name: "Modal", blur: "24px", use: "A dialog or sheet over a scrim. The deepest blur, a near-opaque fill." },
] as const

export const Levels: Story = {
  render: () => (
    <div className="relative grid w-[720px] grid-cols-3 gap-4 overflow-hidden rounded-2xl bg-background p-6">
      <span aria-hidden="true" className="absolute -left-10 top-0 size-56 rounded-full bg-glow-1" />
      <span aria-hidden="true" className="absolute -right-10 bottom-0 size-56 rounded-full bg-glow-2" />
      {LEVELS.map((level) => (
        <section key={level.id} data-level={level.id} aria-labelledby={`level-${level.id}`} className={`${level.utility} relative rounded-xl p-4`}>
          <h3 id={`level-${level.id}`} className="m-0 text-base font-semibold">
            {level.name}
          </h3>
          <p className="m-0 mt-1 text-sm text-muted-foreground">{level.use}</p>
          <p className="m-0 mt-2 font-mono text-xs">
            <span className="sr-only">Blur: </span>
            {level.blur}
          </p>
          <div className="glass-inset mt-3 rounded-lg p-2 text-xs">Recessed row</div>
        </section>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const panel = (id: string) => canvasElement.querySelector<HTMLElement>(`[data-level="${id}"]`)!
    const blur = (id: string) => getComputedStyle(panel(id)).backdropFilter
    // Solid (more contrast) and forced colours degrade every level to an opaque fill with no blur, by design.
    const degraded = window.matchMedia("(prefers-contrast: more)").matches || window.matchMedia("(forced-colors: active)").matches
    const opaque = (id: string) => {
      const bg = getComputedStyle(panel(id)).backgroundColor
      // A computed alpha comes after a slash, or as the fourth value of a four-value colour function.
      const alpha = /\/\s*([\d.]+)\s*\)$/.exec(bg) ?? /^rgba\(.*,\s*([\d.]+)\s*\)$/.exec(bg)
      return !alpha || Number(alpha[1]) >= 1
    }
    if (degraded) {
      for (const level of LEVELS) {
        await expect(blur(level.id), `${level.id} has no backdrop-filter`).toBe("none")
        await expect(opaque(level.id), `${level.id} has an opaque fill, got ${getComputedStyle(panel(level.id)).backgroundColor}`).toBe(true)
      }
    } else {
      // Only the overlay levels blur, and the modal blurs at least as much as the popover.
      await expect(blur("surface")).toBe("none")
      await expect(blur("popover")).toContain("blur(16px)")
      await expect(blur("modal")).toContain("blur(24px)")
    }
    for (const level of LEVELS) await expect(panel(level.id).querySelector("h3")).toHaveTextContent(level.name)
  },
}
