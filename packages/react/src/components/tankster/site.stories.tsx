import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import {
  PageEyebrow,
  PageHeader,
  PageLede,
  PageTitle,
  SiteBrand,
  SiteFooter,
  SiteFooterLink,
  SiteFooterLinks,
  SiteFooterText,
  SiteHeader,
  SiteNav,
  SiteNavLink,
} from "./site"

const meta = {
  title: "Tankster/Site",
  component: SiteHeader,
  tags: ["autodocs"],
  parameters: { surface: "none" },
} satisfies Meta<typeof SiteHeader>

export default meta
type Story = StoryObj<typeof meta>

// The frame of a public page. On a phone the links are behind a Menu button (a native popover, so it
// works with no script); from md up they sit in a row. The current page is said by more than colour.
export const Header: Story = {
  render: () => (
    <div className="mx-auto w-full max-w-5xl bg-background px-4 text-foreground sm:px-6">
      <SiteHeader>
        <SiteBrand href="/">Tankster AI</SiteBrand>
        <SiteNav aria-label="Main">
          <SiteNavLink href="/products">Products</SiteNavLink>
          <SiteNavLink href="/how-it-works">How it works</SiteNavLink>
          <SiteNavLink href="/open-source">Open source</SiteNavLink>
          <SiteNavLink href="/about" current>
            About
          </SiteNavLink>
        </SiteNav>
      </SiteHeader>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("banner")).toBeInTheDocument()
    // The links are named by their text; the current one says so to assistive technology.
    const nav = canvas.getByRole("navigation", { name: "Main" })
    await expect(nav).toBeInTheDocument()
    // The menu button opens the panel by id, with no script; the panel exists in the server markup.
    const button = nav.querySelector<HTMLButtonElement>('[data-slot="site-menu-button"]')
    await expect(button).not.toBeNull()
    const menu = canvasElement.querySelector(`#${button?.getAttribute("popovertarget")}`)
    await expect(menu).not.toBeNull()
    await expect(menu?.getAttribute("popover")).toBe("auto")
    await expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe("About")
  },
}

export const Footer: Story = {
  render: () => (
    <div className="mx-auto w-full max-w-5xl bg-background px-4 text-foreground sm:px-6">
      <SiteFooter>
        <SiteFooterText>
          © 2026 Example Ltd. Registered in England and Wales, company number 00000000. Registered office: 1 Example
          Street, London. <a href="mailto:hello@example.com">hello@example.com</a>
        </SiteFooterText>
        <SiteFooterLinks>
          <SiteFooterLink href="/privacy">Privacy policy</SiteFooterLink>
          <SiteFooterLink href="/terms">Terms of service</SiteFooterLink>
          <SiteFooterLink href="/security">Security</SiteFooterLink>
        </SiteFooterLinks>
      </SiteFooter>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("contentinfo")).toBeInTheDocument()
    await expect(canvas.getAllByRole("listitem")).toHaveLength(3)
    await expect(canvas.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/privacy")
  },
}

export const Page: Story = {
  render: () => (
    <div className="mx-auto w-full max-w-5xl bg-background px-4 py-8 text-foreground sm:px-6">
      <PageHeader>
        <PageEyebrow>About</PageEyebrow>
        <PageTitle>What we build, and who builds it</PageTitle>
        <PageLede>Two sentences that say what this page is for, in plain words.</PageLede>
      </PageHeader>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("What we build, and who builds it")
    await expect(canvas.getAllByRole("heading", { level: 1 })).toHaveLength(1)
  },
}
