import { cn } from "../../lib/utils.ts"

/**
 * The Tankster mark: a muted apex, an ember base and the signal pixel. Decorative by default; pass a
 * `title` to make it an image with that accessible name. `live={false}` dims the signal.
 */
function Mark({
  className,
  title,
  live = true,
  ...props
}: React.ComponentProps<"svg"> & { title?: string; live?: boolean }) {
  return (
    <svg
      data-slot="mark"
      viewBox="0 0 100 100"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
      className={cn("size-6 shrink-0", className)}
      {...props}
    >
      <path d="M50 20 72.22 58.5H27.78Z" className="fill-muted-foreground" />
      <path d="M27.78 58.5h44.44L90.4 90H9.6Z" className="fill-primary" />
      <rect
        x="43"
        y="0"
        width="14"
        height="14"
        rx="3"
        data-live={live}
        className="fill-signal data-[live=false]:fill-muted-foreground data-[live=true]:animate-signal-pulse"
      />
    </svg>
  )
}

export { Mark }
