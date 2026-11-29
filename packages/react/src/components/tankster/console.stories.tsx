import type { Meta, StoryObj } from "@storybook/react-vite"
import { ActivityIcon, CircleDollarSignIcon, HomeIcon, InboxIcon, PlugIcon } from "lucide-react"
import { expect, within } from "storybook/test"

import { Nav, NavInset, NavItem, NavLink, NavList } from "./nav"
import { Sparkline } from "./sparkline"
import { Stat, StatGroup } from "./stat"
import { Timeline, TimelineItem } from "./timeline"

const meta = {
  title: "Tankster/Console",
  tags: ["autodocs"],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

// The money strip: what came in, what went out, and the trend, each said in words.
export const MoneyStrip: Story = {
  render: () => (
    <StatGroup className="w-[560px] max-w-full">
      <Stat label="Earned this month" value="$412.50" change="18% on last month" trend="up" tone="positive" />
      <Stat label="Spent" value="£0" change="the same as last month" trend="flat" />
      <Stat label="Waiting for you" value="2" change="1 more than yesterday" trend="up" tone="negative" />
    </StatGroup>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const terms = c.getAllByRole("term")
    await expect(terms.map((t) => t.textContent)).toEqual(["Earned this month", "Spent", "Waiting for you"])
    // The direction is in words, read before the change; colour only adds to it.
    const changes = canvasElement.querySelectorAll('[data-slot="stat-change"]')
    await expect(changes[0]).toHaveTextContent("Up: 18% on last month")
    await expect(changes[1]).toHaveTextContent("No change: the same as last month")
    await expect(changes[2]).toHaveAttribute("data-tone", "negative")
  },
}

export const Trend: Story = {
  render: () => (
    <div className="flex w-[320px] flex-col gap-3">
      <Sparkline values={[120, 180, 160, 240, 310, 290, 420, 510, 480, 620, 700, 680, 790, 840]} label="Views a day, last 14 days: 120 rising to 840" />
      <Sparkline tone="destructive" values={[9, 7, 8, 5, 4, 2]} label="Approval rate, last 6 days: 9 falling to 2" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.getByRole("img", { name: "Views a day, last 14 days: 120 rising to 840" })).toBeVisible()
    const line = canvasElement.querySelector('[data-slot="sparkline-line"]')!
    await expect(line.getAttribute("points")?.split(" ")).toHaveLength(14)
    // Drawn with a stroke, never a fill, and never dashed: at rest the whole line shows.
    await expect(line).toHaveAttribute("fill", "none")
    await expect(getComputedStyle(line).strokeDasharray).toBe("none")
    const svg = canvasElement.querySelector('[data-slot="sparkline"]')!
    // Jump the draw-in to its end (as a busy machine eventually would) and check the resting state.
    for (const animation of svg.getAnimations()) animation.finish()
    await expect(getComputedStyle(svg).clipPath).toMatch(/^none$|^inset\((0(px|%)?\s*)+\)$/)
  },
}

export const Activity: Story = {
  render: () => (
    <Timeline className="w-[380px] max-w-full" aria-label="What the factory did">
      <TimelineItem tone="live" status="Running" time="18:31" dateTime="2026-11-26T18:31:00Z" title="Cutting 4 clips from a creator's upload" />
      <TimelineItem tone="success" status="Joined" time="18:04" dateTime="2026-11-26T18:04:00Z" title="Vyro campaign for a GTA 6 creator">
        Inside the standing grant: $1.50 per 1,000 views, $2,000 left.
      </TimelineItem>
      <TimelineItem tone="warning" status="Waiting for you" time="17:40" dateTime="2026-11-26T17:40:00Z" title="A dedicated YouTube channel for GTA 6" />
      <TimelineItem tone="danger" status="Refused" time="16:12" dateTime="2026-11-26T16:12:00Z" title="A clip with unshielded music">
        The house rules keep the game's soundtrack out.
      </TimelineItem>
    </Timeline>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const items = c.getAllByRole("listitem")
    await expect(items).toHaveLength(4)
    await expect(items[3]).toHaveTextContent("Refused")
    await expect(items[0].querySelector("time")).toHaveAttribute("datetime", "2026-11-26T18:31:00Z")
    // The marker is decoration: the state is the word beside the time.
    await expect(items[0].querySelector('[data-slot="timeline-marker"]')).toHaveAttribute("aria-hidden", "true")
  },
}

const LINKS = [
  { href: "#home", label: "Home", icon: <HomeIcon />, current: true },
  { href: "#campaigns", label: "Campaigns", icon: <CircleDollarSignIcon /> },
  { href: "#approvals", label: "Approvals", icon: <InboxIcon />, badge: "2" },
  { href: "#activity", label: "Activity", icon: <ActivityIcon /> },
  { href: "#connect", label: "Connect", icon: <PlugIcon /> },
]

export const Navigation: Story = {
  render: () => (
    <Nav aria-label="Main" className="w-[380px] max-w-full">
      <NavList>
        {LINKS.map((l) => (
          <NavItem key={l.href}>
            <NavLink href={l.href} current={l.current} icon={l.icon} badge={l.badge} badgeLabel="waiting">
              {l.label}
            </NavLink>
          </NavItem>
        ))}
      </NavList>
    </Nav>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const nav = c.getByRole("navigation", { name: "Main" })
    const links = within(nav).getAllByRole("link")
    await expect(links).toHaveLength(5)
    await expect(c.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page")
    await expect(c.getByRole("link", { name: "Campaigns" })).not.toHaveAttribute("aria-current")
    // A badge is read with what it counts.
    await expect(c.getByRole("link", { name: "Approvals 2 waiting" })).toBeVisible()
  },
}

// The whole app frame: on a phone the nav is a bar fixed to the bottom and the inset keeps the
// last content clear of it; from md up it is a sticky rail beside the content.
export const AppShell: Story = {
  parameters: { surface: "none", layout: "fullscreen" },
  render: () => (
    <div className="flex min-h-dvh flex-col gap-4 p-4 md:flex-row">
      <Nav aria-label="Main" placement="app">
        <NavList>
          {LINKS.map((l) => (
            <NavItem key={l.href}>
              <NavLink href={l.href} current={l.current} icon={l.icon} badge={l.badge} badgeLabel="waiting">
                {l.label}
              </NavLink>
            </NavItem>
          ))}
        </NavList>
      </Nav>
      <main className="glass flex min-w-0 flex-1 flex-col gap-4 rounded-2xl p-4">
        <StatGroup>
          <Stat label="Earned this month" value="$412.50" change="18% on last month" trend="up" tone="positive" />
          <Stat label="Spent" value="£0" change="the same as last month" trend="flat" />
        </StatGroup>
        <Timeline aria-label="What the factory did">
          <TimelineItem tone="success" status="Joined" time="18:04" dateTime="2026-11-26T18:04:00Z" title="Vyro campaign for a GTA 6 creator" />
          <TimelineItem tone="warning" status="Waiting for you" time="17:40" dateTime="2026-11-26T17:40:00Z" title="A dedicated YouTube channel for GTA 6" />
        </Timeline>
        <NavInset />
      </main>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    const nav = c.getByRole("navigation", { name: "Main" })
    await expect(nav).toHaveAttribute("data-placement", "app")
    // The inset is decoration that only reserves room.
    await expect(canvasElement.querySelector('[data-slot="nav-inset"]')).toHaveAttribute("aria-hidden", "true")
    await expect(c.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page")
  },
}
