import * as React from "react"
import { MenuIcon } from "lucide-react"

import { cn } from "../../lib/utils.ts"

// The parts of a public website's page frame: the header with its navigation, the footer, and the
// heading that opens a page. They are server-complete (no style attribute, no client effect): the
// mobile menu is a native popover, opened by `popovertarget`, so it opens, closes on Escape or a click
// outside, and returns focus to its button without JavaScript. From `md` up the same list is laid out
// inline and the button is gone. A page has one SiteNav, so the menu has one fixed id.

const MENU_ID = "site-menu"

/** React's server renderer writes `popoverTarget` as written; HTML wants the lower-case attribute. */
const MENU_TARGET = { popovertarget: MENU_ID } as React.ButtonHTMLAttributes<HTMLButtonElement>

const FOCUS =
  "outline-none focus-visible:ring-3 focus-visible:ring-[color-mix(in_oklab,var(--ring),transparent_60%)]"

/** The bar across the top of a page: the brand on one side, the navigation on the other. */
function SiteHeader({ className, ...props }: Omit<React.ComponentProps<"header">, "style">) {
  return (
    <header
      data-slot="site-header"
      className={cn("flex items-center justify-between gap-4 py-3", className)}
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
        "inline-flex min-h-11 items-center rounded-lg px-1 text-base font-semibold tracking-tight whitespace-nowrap text-foreground no-underline",
        FOCUS,
        className,
      )}
      {...props}
    />
  )
}

/**
 * The main navigation. On a phone it is a "Menu" button that opens the links in a panel under the
 * header (each link a 44 px target); from `md` up the links sit in a row. Give it an `aria-label`
 * ("Main"). Its children are `SiteNavLink`s.
 */
function SiteNav({
  className,
  menuLabel = "Menu",
  children,
  ...props
}: Omit<React.ComponentProps<"nav">, "style"> & {
  /** The words on the button that opens the links on a phone, in the product's language. */
  menuLabel?: string
}) {
  return (
    <nav data-slot="site-nav" className={cn("flex items-center", className)} {...props}>
      <button
        type="button"
        data-slot="site-menu-button"
        {...MENU_TARGET}
        className={cn(
          "inline-flex min-h-11 items-center gap-2 rounded-xl border border-input bg-secondary px-4 text-sm font-medium text-secondary-foreground md:hidden",
          "hover:bg-accent",
          FOCUS,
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

/**
 * One destination. The current page's link has `aria-current="page"` and says so by more than
 * colour: heavier text and an underline.
 */
function SiteNavLink({
  className,
  current = false,
  ...props
}: Omit<React.ComponentProps<"a">, "style"> & { current?: boolean }) {
  return (
    <li data-slot="site-nav-item" className="min-w-0">
      <a
        data-slot="site-nav-link"
        data-current={current}
        aria-current={current ? "page" : undefined}
        className={cn(
          "flex min-h-11 items-center rounded-xl px-3 text-base text-foreground no-underline hover:bg-accent",
          "md:min-h-10 md:text-sm md:text-muted-foreground md:hover:text-foreground",
          "data-[current=true]:font-semibold data-[current=true]:underline data-[current=true]:decoration-brand-text data-[current=true]:decoration-2 data-[current=true]:underline-offset-8 md:data-[current=true]:text-foreground",
          FOCUS,
          className,
        )}
        {...props}
      />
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
  SiteFooter,
  SiteFooterText,
  SiteFooterLinks,
  SiteFooterLink,
  PageHeader,
  PageEyebrow,
  PageTitle,
  PageLede,
}
