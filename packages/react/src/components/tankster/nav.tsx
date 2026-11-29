import * as React from "react"

import { cn, hasText } from "../../lib/utils.ts"

/**
 * An app's main navigation: tabs along the bottom of a phone, a rail down the side from `md` up.
 * `placement="inline"` (the default) lays it out where it sits; `placement="app"` fixes it to the
 * bottom of the viewport on a phone and makes it a sticky rail on wider screens (the page leaves
 * room for it). The current page's link has aria-current="page" and says so by more than colour:
 * its icon and label take the brand tone and it gains an indicator bar. Give the `<nav>` an
 * `aria-label` when a page has more than one.
 */
function Nav({
  className,
  placement = "inline",
  ...props
}: Omit<React.ComponentProps<"nav">, "style"> & { placement?: "inline" | "app" }) {
  return (
    <nav
      data-slot="nav"
      data-placement={placement}
      className={cn(
        "glass rounded-2xl p-1.5",
        "data-[placement=app]:fixed data-[placement=app]:inset-x-2 data-[placement=app]:bottom-[max(0.5rem,env(safe-area-inset-bottom))] data-[placement=app]:z-10",
        "md:data-[placement=app]:sticky md:data-[placement=app]:inset-x-auto md:data-[placement=app]:top-4 md:data-[placement=app]:bottom-auto md:data-[placement=app]:w-56 md:data-[placement=app]:self-start",
        className,
      )}
      {...props}
    />
  )
}

function NavList({ className, ...props }: Omit<React.ComponentProps<"ul">, "style">) {
  return (
    <ul
      data-slot="nav-list"
      // list-none removes list semantics in Safari and VoiceOver; the role puts them back.
      role="list"
      className={cn("m-0 grid list-none auto-cols-fr grid-flow-col gap-2 p-0 md:grid-flow-row md:auto-cols-auto", className)}
      {...props}
    />
  )
}

function NavItem({ className, ...props }: Omit<React.ComponentProps<"li">, "style">) {
  return <li data-slot="nav-item" className={cn("min-w-0", className)} {...props} />
}

/**
 * One destination. `icon` is decoration (hidden from assistive technology); the label names the
 * link. `badge` is a count that needs attention ("3"), read after the label (`badgeLabel` says what
 * it counts, in the product's words).
 */
function NavLink({
  className,
  current = false,
  icon,
  badge,
  badgeLabel,
  children,
  ...props
}: Omit<React.ComponentProps<"a">, "style"> & {
  current?: boolean
  icon?: React.ReactNode
  /** A count or a short word; nothing is drawn when it is blank. */
  badge?: string | number
  /** What the badge counts ("waiting"), read after it: the product's words. */
  badgeLabel?: string
}) {
  return (
    <a
      data-slot="nav-link"
      data-current={current}
      aria-current={current ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-xs font-medium text-muted-foreground no-underline outline-none",
        "transition-[background-color,color,box-shadow] duration-200 ease-out hover:bg-accent hover:text-foreground",
        "focus-visible:ring-3 focus-visible:ring-[color-mix(in_oklab,var(--ring),transparent_60%)]",
        "md:flex-row md:justify-start md:gap-2.5 md:px-3 md:text-sm",
        "[&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
        "data-[current=true]:bg-[color-mix(in_oklab,var(--primary),transparent_88%)] data-[current=true]:text-foreground data-[current=true]:[&_svg]:text-brand-text",
        // The indicator: a bar under the tab on a phone, beside the item on the rail.
        "after:absolute after:inset-x-1/4 after:bottom-0.5 after:h-0.5 after:rounded-full after:bg-transparent after:transition-colors data-[current=true]:after:bg-brand-text",
        "md:after:inset-x-auto md:after:start-0.5 md:after:top-1/4 md:after:bottom-1/4 md:after:h-auto md:after:w-0.5",
        className,
      )}
      {...props}
    >
      {icon ? <span aria-hidden="true" className="inline-flex">{icon}</span> : null}
      <span className="max-w-full truncate">{children}</span>
      {hasText(badge) ? (
        <span
          data-slot="nav-badge"
          className="absolute end-1 top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[0.6875rem] leading-5 font-semibold text-primary-foreground tabular-nums md:static md:ms-auto"
        >
          {badge}
          {badgeLabel ? <span className="sr-only">{` ${badgeLabel}`}</span> : null}
        </span>
      ) : null}
    </a>
  )
}

/**
 * Room for the app bar: put it last in the page's content when the nav is `placement="app"`, so
 * nothing ends up under the bar on a phone. It takes no room from `md` up, where the nav is a rail.
 */
function NavInset({ className, ...props }: Omit<React.ComponentProps<"div">, "style">) {
  return (
    <div
      data-slot="nav-inset"
      aria-hidden="true"
      className={cn("h-[calc(4.75rem+env(safe-area-inset-bottom))] shrink-0 md:hidden", className)}
      {...props}
    />
  )
}

export { Nav, NavList, NavItem, NavLink, NavInset }
