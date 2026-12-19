import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { trustedUserEvent } from "#trusted-events"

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
  SiteMenuGroup,
  SiteMenuLink,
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

// The floating glass header with the sheet menu: on a phone the links open in a full-screen modal
// dialog that holds keyboard focus until it is closed (Close, or Escape), then focus returns to Menu.
// From md up the links sit in a row as pills and Menu is gone. The stories run at 1024 px, so the
// phone's behaviour is tested in test/browser/recipes.browser.test.ts at 400 px.
export const FloatingWithSheet: Story = {
  render: () => (
    <div className="mx-auto w-full max-w-5xl bg-background px-3 pb-24 text-foreground sm:px-6">
      <SiteHeader floating>
        <SiteBrand href="/">Tankster AI</SiteBrand>
        <SiteNav
          aria-label="Main"
          menu="sheet"
          sheetBrand={<SiteBrand href="/">Tankster AI</SiteBrand>}
          sheet={
            <>
              <SiteMenuGroup id="menu-build" label="What we build">
                <SiteMenuLink href="/products" current about="Every product, at the stage it has reached.">
                  Products
                </SiteMenuLink>
                <SiteMenuLink href="/open-source" about="The code you can read and run today.">
                  Open source
                </SiteMenuLink>
              </SiteMenuGroup>
              <SiteMenuGroup id="menu-company" label="The company">
                <SiteMenuLink href="/about" about="The company and its founder.">
                  About
                </SiteMenuLink>
              </SiteMenuGroup>
            </>
          }
        >
          <SiteNavLink href="/products" look="pill" current>
            Products
          </SiteNavLink>
          <SiteNavLink href="/open-source" look="pill">
            Open source
          </SiteNavLink>
          <SiteNavLink href="/about" look="pill">
            About
          </SiteNavLink>
        </SiteNav>
      </SiteHeader>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const nav = canvas.getByRole("navigation", { name: "Main" })
    const button = nav.querySelector<HTMLButtonElement>('[data-slot="site-menu-button"]')!
    const sheet = canvasElement.querySelector<HTMLDialogElement>('dialog[data-slot="site-menu"]')!
    // The sheet is a dialog in the server markup, opened by invoker command, named for what it is.
    await expect(sheet.id).toBe(button.getAttribute("commandfor"))
    await expect(button.getAttribute("command")).toBe("show-modal")
    await expect(sheet.getAttribute("aria-labelledby")).toBe(`${sheet.id}-title`)
    await expect(sheet.ownerDocument.getElementById(`${sheet.id}-title`)?.textContent).toBe("Menu")
    await expect(sheet.open).toBe(false)
    if (getComputedStyle(button).display === "none") {
      // From md: the row of pills, the current one said in words to assistive technology.
      await expect(nav.querySelector('[data-slot="site-nav-list"] [aria-current="page"]')?.textContent).toBe("Products")
      return
    }
    await userEvent.click(button)
    await waitFor(() => expect(sheet.open).toBe(true))
    const close = within(sheet).getByRole("button", { name: "Close" })
    // Focus starts inside the sheet and stays there: the page behind is inert while it is open.
    await waitFor(() => expect(close).toHaveFocus())
    await expect(within(sheet).getByRole("list", { name: "What we build" })).toBeInTheDocument()
    await expect(within(sheet).getByRole("link", { name: /^Products/ })).toHaveAttribute("aria-current", "page")
    await userEvent.click(close)
    await waitFor(() => expect(sheet.open).toBe(false))
    await waitFor(() => expect(button).toHaveFocus())
    if (trustedUserEvent) {
      // Escape closes it too, and focus goes back to Menu.
      await userEvent.click(button)
      await waitFor(() => expect(sheet.open).toBe(true))
      await trustedUserEvent.keyboard("{Escape}")
      await waitFor(() => expect(sheet.open).toBe(false))
      await waitFor(() => expect(button).toHaveFocus())
    }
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
