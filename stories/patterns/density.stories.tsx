import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"

import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { SettingGroup, SettingRow } from "@/components/tankster/setting-row"

// `data-density` on a container remaps the spacing and control heights of Table, Field, Button, Input and
// list rows inside it. One story per mode, the same screen in each: the default is today's sizes, compact
// is for dense tables and toolbars, comfortable is the larger target. Variation is the attribute, never
// a style; a touch screen (pointer: coarse) gets the default sizes in compact, inside a comfortable region too.
const meta = {
  title: "Patterns/Density",
  parameters: { surface: "none" },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const ROWS = [
  ["Browser Relay", "Online", "2 min ago"],
  ["Front door", "Online", "9 min ago"],
  ["Website", "Paused", "1 h ago"],
]

function Screen({ density }: { density?: "compact" | "default" | "comfortable" }) {
  return (
    <section data-density={density} aria-label="Relay settings" className="glass flex w-full max-w-[640px] flex-col gap-4 rounded-2xl p-4">
      <form className="flex flex-col gap-3">
        <Field>
          <FieldLabel htmlFor={`name-${density ?? "none"}`}>Relay name</FieldLabel>
          <Input id={`name-${density ?? "none"}`} defaultValue="Always-on browser" aria-describedby={`help-${density ?? "none"}`} />
          <FieldDescription id={`help-${density ?? "none"}`}>Shown in Claude, so you can tell relays apart.</FieldDescription>
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Save</Button>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </div>
      </form>
      <Table label="Relays">
        <TableCaption>Relays and when they last answered</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Relay</TableHead>
            <TableHead scope="col">State</TableHead>
            <TableHead scope="col">Last seen</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ROWS.map((r) => (
            <TableRow key={r[0]}>
              {r.map((cell, i) => (
                <TableCell key={i}>{cell}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <SettingGroup>
        <SettingRow label="Instant wake-up" description="The relay answers within seconds." defaultChecked />
        <SettingRow label="Read sources" description="Sync AI Mode threads." />
      </SettingGroup>
    </section>
  )
}

const rem = (el: Element, prop: "height" | "paddingTop") => parseFloat(getComputedStyle(el)[prop])
const COARSE = () => matchMedia("(pointer: coarse)").matches

async function measure(canvasElement: HTMLElement) {
  const button = canvasElement.querySelector('[data-slot="button"]')!
  const input = canvasElement.querySelector('[data-slot="input"]')!
  const head = canvasElement.querySelector('[data-slot="table-head"]')!
  const cell = canvasElement.querySelector('[data-slot="table-cell"]')!
  const row = canvasElement.querySelector('[data-slot="setting-row"]')!
  return { button: rem(button, "height"), input: rem(input, "height"), head: rem(head, "height"), cell: rem(cell, "paddingTop"), row: row.getBoundingClientRect().height }
}

export const Default: Story = {
  render: () => <Screen density="default" />,
  play: async ({ canvasElement }) => {
    const m = await measure(canvasElement)
    await expect([m.button, m.input, m.head, m.cell]).toEqual([40, 40, 40, 10])
  },
}

// The same screen with no attribute at all: it must measure exactly as "default" does.
export const NoAttribute: Story = {
  render: () => <Screen />,
  play: async ({ canvasElement }) => {
    const m = await measure(canvasElement)
    await expect([m.button, m.input, m.head, m.cell]).toEqual([40, 40, 40, 10])
  },
}

export const Compact: Story = {
  render: () => <Screen density="compact" />,
  play: async ({ canvasElement }) => {
    const m = await measure(canvasElement)
    // Never under the 24 px target floor; and a coarse pointer keeps the default sizes.
    await expect(m.button).toBeGreaterThanOrEqual(24)
    await expect([m.button, m.input, m.head, m.cell]).toEqual(COARSE() ? [40, 40, 40, 10] : [32, 32, 32, 6])
  },
}

export const Comfortable: Story = {
  render: () => <Screen density="comfortable" />,
  play: async ({ canvasElement }) => {
    const m = await measure(canvasElement)
    await expect([m.button, m.input, m.head, m.cell]).toEqual([44, 44, 48, 14])
    await expect(m.row).toBeGreaterThanOrEqual(52)
  },
}
