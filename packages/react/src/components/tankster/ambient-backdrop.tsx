import { cn } from "../../lib/utils.ts"

/**
 * The soft ember and rose glows that glass panels frost over. Purely decorative (aria-hidden), fixed
 * behind its parent's content; under reduced transparency or more contrast it disappears, leaving
 * the plain background. Put it first inside a `relative isolate` container: `isolate` keeps its
 * negative z-index above the container's own background. Text and controls never sit on the glow
 * itself; put them on glass, glass-inset, popover or the plain background.
 */
function AmbientBackdrop({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="ambient-backdrop"
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 overflow-hidden reduce-transparency:hidden contrast-more:hidden forced-colors:hidden",
        className
      )}
      {...props}
    >
      <div className="absolute -top-1/4 -left-1/4 size-[70%] rounded-full bg-[radial-gradient(circle,var(--glow-1),transparent_68%)] blur-2xl" />
      <div className="absolute -top-1/3 left-1/3 size-[65%] rounded-full bg-[radial-gradient(circle,var(--glow-2),transparent_68%)] blur-2xl" />
      <div className="absolute right-[-15%] bottom-[-20%] size-[55%] rounded-full bg-[radial-gradient(circle,var(--glow-1),transparent_70%)] opacity-60 blur-3xl" />
    </div>
  )
}

export { AmbientBackdrop }
