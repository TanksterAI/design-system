import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor, within } from "storybook/test"

import { trustedUserEvent } from "#trusted-events"

import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "./table"

const meta = {
  title: "Components/Table",
  component: Table,
  tags: ["autodocs"],
} satisfies Meta<typeof Table>

export default meta
type Story = StoryObj<typeof meta>

const ROWS = [
  ["Vyro", "GTA 6 creator clips", "$1.50", "$2,000", "Joined"],
  ["Content Rewards", "Launch-week moments", "$1.20", "$850", "Ranked 2nd"],
  ["Content Rewards", "Heist highlights", "$0.90", "$400", "Below your floor"],
]

export const Campaigns: Story = {
  args: { label: "Campaigns" },
  render: (args) => (
    <div className="w-[640px] max-w-full">
      <Table {...args}>
        <TableCaption>Open campaigns, best rate first</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Marketplace</TableHead>
            <TableHead scope="col">Campaign</TableHead>
            <TableHead scope="col" sort="descending" sortHref="#rate">
              Per 1,000 views
            </TableHead>
            <TableHead scope="col">Budget left</TableHead>
            <TableHead scope="col">State</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ROWS.map((r) => (
            <TableRow key={r[1]}>
              {r.map((cell, i) => (
                <TableCell key={i}>{cell}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={3}>3 campaigns</TableCell>
            <TableCell colSpan={2}>$3,250 left in all</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const region = c.getByRole("region", { name: "Campaigns" })
    // The scroll region takes focus, so a wide table scrolls from the keyboard.
    await expect(region).toHaveAttribute("tabindex", "0")
    const table = c.getByRole("table", { name: "Open campaigns, best rate first" })
    await expect(within(table).getAllByRole("columnheader")).toHaveLength(5)
    const sorted = c.getByRole("columnheader", { name: "Per 1,000 views" })
    await expect(sorted).toHaveAttribute("aria-sort", "descending")
    await expect(within(sorted).getByRole("link", { name: "Per 1,000 views" })).toHaveAttribute("href", "#rate")
    await expect(c.getByRole("columnheader", { name: "Marketplace" })).not.toHaveAttribute("aria-sort")
    await expect(within(table).getAllByRole("row")).toHaveLength(5)
  },
}

// Wider than a phone: the cells keep their lines and the region scrolls sideways.
export const Wide: Story = {
  args: { label: "Posts" },
  render: (args) => (
    <div className="w-[320px]">
      <Table {...args}>
        <TableCaption>Today's posts</TableCaption>
        <TableHeader>
          <TableRow>
            {["Clip", "Platform", "Posted", "Views", "Watch time", "Earned"].map((h) => (
              <TableHead key={h} scope="col">
                {h}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            {["Rooftop chase", "YouTube Shorts", "14:20", "12,400", "71%", "$18.60"].map((v) => (
              <TableCell key={v}>{v}</TableCell>
            ))}
          </TableRow>
        </TableBody>
      </Table>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Posts" })
    await expect(region.scrollWidth).toBeGreaterThan(region.clientWidth)
    region.focus()
    await expect(region).toHaveFocus()
    // Only trusted input scrolls (Playwright's, under the Vitest browser projects).
    if (trustedUserEvent) {
      await trustedUserEvent.keyboard("{ArrowRight}")
      await waitFor(() => expect(region.scrollLeft).toBeGreaterThan(0))
    }
  },
}
