import * as React from "react"
import { MenuIcon, XIcon } from "lucide-react"

import { cn } from "../../lib/utils.ts"

// The parts of a public website's page frame: the header with its navigation, the footer, and the
// heading that opens a page. They are server-complete (no style attribute, no client effect): the
// mobile menu is a native popover, opened by `popovertarget`, so it opens, closes on Escape or a click
// outside, and returns focus to its button without JavaScript. From `md` up the same list is laid out
// inline and the button is gone. A page has one SiteNav, so the menu has one fixed id.

const MENU_ID = "site-menu"

/** React's server renderer writes `popoverTarget` as written; HTML wants the lower-case attribute. */
const MENU_TARGET = { popovertarget: MENU_ID } as React.ButtonHTMLAttributes<HTMLButtonElement>

/** Invoker-command attributes for the sheet menu (the Dialog's pattern), which React does not yet type. */
function command(action: "show-modal" | "close") {
  return { commandfor: MENU_ID, command: action } as React.ButtonHTMLAttributes<HTMLButtonElement>
}

const FOCUS =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring"
// A press answers the hand the way Button does.
const PRESS = "active:not-aria-[haspopup]:scale-[0.97]"

/**
 * The bar across the top of a page: the brand on one side, the navigation on the other. `floating`
 * makes it a glass pill that stays at the top as the page scrolls, and carries it unchanged across a
 * page transition (`view-transition-name: site-header`, see transitions.css).
 */
function SiteHeader({
  className,
  floating = false,
  ...props
}: Omit<React.ComponentProps<"header">, "style"> & { floating?: boolean }) {
  return (
    <header
      data-slot="site-header"
      data-floating={floating || undefined}
      className={cn(
        "flex items-center justify-between gap-4 py-3",
        floating && "glass sticky top-3 z-40 rounded-full py-1.5 ps-4 pe-1.5 [view-transition-name:site-header]",
        className,
      )}
      {...props}
    />
  )
}

/** The company's name (or its logo, once it has one) as a link home. */
function SiteBrand({ className, ...props }: Omit<React.ComponentProps<"a">, "style">) {
  return (
    <a
      data-slot="site-brand"
      className={cn(
        "inline-flex min-h-11 items-center rounded-lg px-1 text-base font-semibold tracking-tight whitespace-nowrap text-foreground no-underline hover:bg-accent",
        FOCUS,
        PRESS,
        className,
      )}
      {...props}
    />
  )
}

/**
 * The main navigation. Give it an `aria-label` ("Main"). Its children are `SiteNavLink`s. From `md` up
 * they sit in a row. On a phone they are behind a Menu button, in one of two ways:
 *
 * - `menu="panel"` (the default): a native popover, a panel under the header.
 * - `menu="sheet"`: a full-screen sheet on the native modal `<dialog>`, opened and closed by invoker
 *   commands with no script. Being modal, it keeps keyboard focus inside it, hides the page behind it
 *   from assistive technology, closes on Escape and returns focus to the button. `sheet` replaces the
 *   links it shows (for `SiteMenuGroup`s); `sheetBrand` sits beside its Close button.
 *
 *   Invoker commands are in Chrome 135, Firefox 144 and Safari 26.2. Where they are missing (iOS 18
 *   and older) Menu does nothing, and this is a public site's only way to its pages on a phone: a
 *   product that uses the sheet ships the invokers polyfill under its own CSP nonce, or keeps the
 *   default panel. One link per page is `current`: two `nav-pill`s at once cancel a page transition.
 */
function SiteNav({
  className,
  menuLabel = "Menu",
  closeLabel = "Close",
  menu = "panel",
  sheet,
  sheetBrand,
  children,
  ...props
}: Omit<React.ComponentProps<"nav">, "style"> & {
  /** The words on the button that opens the links on a phone, in the product's language. */
  menuLabel?: string
  /** The words on the sheet's close button. */
  closeLabel?: string
  menu?: "panel" | "sheet"
  /** The sheet's content, when it should differ from the row of links (groups, an action). */
  sheet?: React.ReactNode
  /** What sits at the top of the sheet beside Close: usually the SiteBrand again. */
  sheetBrand?: React.ReactNode
}) {
  if (menu === "sheet") {
    // Menu and Close are the same size in the same place, so the button seems to change in the hand.
    // Its edge is the control-edge role, 3:1 on glass (Menu sits in the floating header, Close in the
    // sheet's glass bar), as the panel's button.
    const toggle = cn(
      "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-input px-3 text-sm font-medium text-foreground no-underline hover:bg-accent",
      FOCUS,
      PRESS,
    )
    return (
      <nav data-slot="site-nav" data-menu="sheet" className={cn("flex min-w-0 items-center gap-2", className)} {...props}>
        <ul data-slot="site-nav-list" role="list" className="m-0 hidden list-none items-center gap-2 p-0 md:flex">
          {children}
        </ul>
        <button type="button" data-slot="site-menu-button" aria-haspopup="dialog" {...command("show-modal")} className={cn(toggle, "md:hidden")}>
          <MenuIcon aria-hidden="true" className="size-4 shrink-0" />
          {menuLabel}
        </button>
        <dialog
          id={MENU_ID}
          data-slot="site-menu"
          aria-labelledby={`${MENU_ID}-title`}
          className={cn(
            // The whole screen, the page's own background with its glow behind glass (text and controls
            // sit only on the glass, as everywhere); the page behind is inert, and
            // a scroll in it never moves the page. Opened on a phone, it stays open if the window
            // widens: hiding an open modal would leave the page inert behind nothing.
            "fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none flex-col overflow-y-auto overscroll-contain border-0 bg-background bg-[radial-gradient(120%_60%_at_0%_0%,var(--glow-1),transparent_70%)] p-0 text-foreground open:flex",
            "backdrop:bg-transparent",
            // It rises and fades in; under reduced motion it simply appears (theme.css's one rule).
            "opacity-0 translate-y-3 transition-[opacity,translate,display,overlay] transition-discrete duration-state ease-state open:translate-y-0 open:opacity-100 starting:open:translate-y-3 starting:open:opacity-0",
          )}
        >
          <h2 id={`${MENU_ID}-title`} className="sr-only">
            {menuLabel}
          </h2>
          {/* The floating header's own glass bar, box and padding, so Close lands where Menu was. */}
          <div className="px-3 pt-3 sm:px-6">
            <div className="glass flex items-center justify-between gap-4 rounded-full py-1.5 ps-4 pe-1.5">
              {sheetBrand ?? <span />}
              <button type="button" data-slot="site-menu-close" {...command("close")} className={toggle} autoFocus>
                <XIcon aria-hidden="true" className="size-4 shrink-0" />
                {closeLabel}
              </button>
            </div>
          </div>
          <div data-slot="site-menu-body" className="glass mx-3 mt-4 mb-6 flex flex-col gap-8 rounded-3xl p-4 sm:mx-6">
            {sheet ?? (
              // The row's links again; their pill gives up its transition name here (important: the
              // current link's own rule is more specific), so a page never has two, which would cancel
              // the transition. An id on a link would repeat: use `sheet`.
              <ul role="list" className="m-0 flex list-none flex-col gap-2 p-0 [&_*]:[view-transition-name:none]!">
                {children}
              </ul>
            )}
          </div>
        </dialog>
      </nav>
    )
  }
  return (
    <nav data-slot="site-nav" className={cn("flex items-center", className)} {...props}>
      <button
        type="button"
        data-slot="site-menu-button"
        {...MENU_TARGET}
        className={cn(
          "inline-flex min-h-11 items-center gap-2 rounded-xl border border-input bg-secondary px-4 text-sm font-medium text-secondary-foreground md:hidden",
          "hover:border-ring hover:bg-accent",
          FOCUS,
          PRESS,
        )}
      >
        <MenuIcon aria-hidden="true" className="size-4 shrink-0" />
        {menuLabel}
      </button>
      <ul
        id={MENU_ID}
        popover="auto"
        role="list"
        data-slot="site-menu"
        className={cn(
          // A phone: a panel on the popover surface, under the header.
          "fixed inset-x-4 top-[4.5rem] m-0 max-h-[calc(100dvh-6rem)] w-auto list-none gap-1 overflow-y-auto [&:popover-open]:grid rounded-2xl border border-border bg-popover p-2 text-popover-foreground shadow-[0_18px_48px_-12px_var(--glass-shadow)]",
          // From md: no panel, the links in a row on the page.
          "md:static md:m-0 md:flex md:[&:popover-open]:flex md:max-h-none md:w-auto md:flex-row md:items-center md:gap-2 md:overflow-visible md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none",
        )}
      >
        {children}
      </ul>
    </nav>
  )
}

/** A labelled group of links in the sheet menu: its label names the list for assistive technology. */
function SiteMenuGroup({
  id,
  label,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "style" | "id"> & {
  /** Unique on the page: the list is named by `${id}-label`. */
  id: string
  label: React.ReactNode
}) {
  return (
    <div data-slot="site-menu-group" className={cn("flex flex-col gap-2", className)} {...props}>
      <p id={`${id}-label`} className="m-0 px-3 text-sm text-muted-foreground">
        {label}
      </p>
      <ul role="list" aria-labelledby={`${id}-label`} className="m-0 flex list-none flex-col gap-2 p-0">
        {children}
      </ul>
    </div>
  )
}

/**
 * One destination. The current page's link has `aria-current="page"` and says so by more than
 * colour: heavier text, and an underline (`look="underline"`, the default) or a filled pill
 * (`look="pill"`, for the floating header). The pill carries `view-transition-name: nav-pill`, so a
 * page transition moves it from the old page's link to the new one's.
 */
function SiteNavLink({
  className,
  current = false,
  look = "underline",
  ...props
}: Omit<React.ComponentProps<"a">, "style"> & { current?: boolean; look?: "underline" | "pill" }) {
  return (
    <li data-slot="site-nav-item" className="min-w-0">
      <a
        data-slot="site-nav-link"
        data-current={current}
        data-look={look}
        aria-current={current ? "page" : undefined}
        className={cn(
          look === "pill"
            ? "flex min-h-9 items-center rounded-full px-3 text-sm whitespace-nowrap text-muted-foreground no-underline hover:bg-accent hover:text-foreground data-[current=true]:bg-accent data-[current=true]:font-semibold data-[current=true]:text-foreground data-[current=true]:[view-transition-name:nav-pill]"
            : cn(
                "flex min-h-11 items-center rounded-xl px-3 text-base text-foreground no-underline hover:bg-accent",
                "md:min-h-10 md:text-sm md:text-muted-foreground md:hover:text-foreground",
                "data-[current=true]:font-semibold data-[current=true]:underline data-[current=true]:decoration-brand-text data-[current=true]:decoration-2 data-[current=true]:underline-offset-8 md:data-[current=true]:text-foreground",
              ),
          FOCUS,
          PRESS,
          className,
        )}
        {...props}
      />
    </li>
  )
}

/**
 * One destination in the sheet menu: the page's name, large, and a line on what it holds. The current
 * page is filled and `aria-current="page"`.
 */
function SiteMenuLink({
  className,
  current = false,
  about,
  children,
  ...props
}: Omit<React.ComponentProps<"a">, "style"> & { current?: boolean; about?: React.ReactNode }) {
  return (
    <li data-slot="site-menu-item" className="min-w-0">
      <a
        data-slot="site-menu-link"
        data-current={current}
        aria-current={current ? "page" : undefined}
        className={cn(
          "flex min-h-14 flex-col justify-center rounded-2xl px-3 py-2 text-foreground no-underline hover:bg-accent data-[current=true]:bg-accent",
          FOCUS,
          PRESS,
          className,
        )}
        {...props}
      >
        <span className="text-xl font-semibold tracking-tight">{children}</span>
        {about && <span className="text-sm text-muted-foreground">{about}</span>}
      </a>
    </li>
  )
}

/** The foot of a page: the legal line, then the links. Put it last, inside the page's width. */
function SiteFooter({ className, ...props }: Omit<React.ComponentProps<"footer">, "style">) {
  return (
    <footer
      data-slot="site-footer"
      className={cn("flex flex-col gap-4 border-t border-border py-8 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

/** A line of words in the footer: who the company is, where it is registered. Links in it are underlined. */
function SiteFooterText({ className, ...props }: Omit<React.ComponentProps<"p">, "style">) {
  return (
    <p
      data-slot="site-footer-text"
      className={cn("m-0 max-w-prose text-pretty [&>a]:text-foreground [&>a]:underline [&>a]:underline-offset-4", className)}
      {...props}
    />
  )
}

function SiteFooterLinks({ className, ...props }: Omit<React.ComponentProps<"ul">, "style">) {
  return (
    <ul
      data-slot="site-footer-links"
      // list-none removes list semantics in Safari and VoiceOver; the role puts them back.
      role="list"
      className={cn("m-0 flex list-none flex-wrap gap-x-2 gap-y-2 p-0", className)}
      {...props}
    />
  )
}

function SiteFooterLink({ className, ...props }: Omit<React.ComponentProps<"a">, "style">) {
  return (
    <li data-slot="site-footer-item" className="min-w-0">
      <a
        data-slot="site-footer-link"
        className={cn(
          "inline-flex min-h-11 items-center rounded-lg px-2 text-foreground underline underline-offset-4 hover:bg-accent md:min-h-8",
          FOCUS,
          PRESS,
          className,
        )}
        {...props}
      />
    </li>
  )
}

/** What opens a page: an optional eyebrow, the one `h1`, and a lede. */
function PageHeader({ className, ...props }: Omit<React.ComponentProps<"header">, "style">) {
  return <header data-slot="page-header" className={cn("flex flex-col gap-3", className)} {...props} />
}

/** A short label above the title (the section of the site). Say it in words; keep it to a few. */
function PageEyebrow({ className, ...props }: Omit<React.ComponentProps<"p">, "style">) {
  return (
    <p
      data-slot="page-eyebrow"
      className={cn("m-0 text-sm font-medium tracking-wide text-brand-text uppercase", className)}
      {...props}
    />
  )
}

/** The page's `h1`. There is one per page. */
function PageTitle({ className, ...props }: Omit<React.ComponentProps<"h1">, "style">) {
  return (
    <h1
      data-slot="page-title"
      className={cn("m-0 text-3xl font-semibold tracking-tight text-balance sm:text-4xl", className)}
      {...props}
    />
  )
}

/** One or two sentences that say what the page is for. */
function PageLede({ className, ...props }: Omit<React.ComponentProps<"p">, "style">) {
  return (
    <p
      data-slot="page-lede"
      className={cn("m-0 max-w-prose text-lg text-pretty text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  SiteHeader,
  SiteBrand,
  SiteNav,
  SiteNavLink,
  SiteMenuGroup,
  SiteMenuLink,
  SiteFooter,
  SiteFooterText,
  SiteFooterLinks,
  SiteFooterLink,
  PageHeader,
  PageEyebrow,
  PageTitle,
  PageLede,
}
