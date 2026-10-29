import { cn } from "../../lib/utils.ts"

// Staggered reveal without inline styles, so the markup also works under a strict style-src CSP.
const DELAYS = ["", "[animation-delay:80ms]", "[animation-delay:160ms]", "[animation-delay:240ms]"]

/**
 * A one-time code shown to be typed elsewhere (a pairing code). The visual copy is spaced into
 * groups and hidden from screen readers; an sr-only copy reads it as plain characters.
 */
function CodeDisplay({
  className,
  code,
  label = "Code",
  groupSize = 4,
  ...props
}: React.ComponentProps<"div"> & { code: string; label?: string; groupSize?: number }) {
  const size = Math.max(1, Math.floor(groupSize) || 1)
  const groups: string[] = []
  for (let i = 0; i < code.length; i += size) groups.push(code.slice(i, i + size))
  return (
    <div data-slot="code-display" className={cn("glass-inset flex flex-col items-center gap-2 rounded-xl px-5 py-4", className)} {...props}>
      <span className="font-mono text-[0.6875rem] tracking-[0.14em] text-muted-foreground uppercase">{label}</span>
      <span aria-hidden="true" className="flex items-center gap-3 font-mono text-3xl font-medium tracking-[0.18em] text-foreground tabular-nums">
        {groups.map((group, index) => (
          <span key={index} className={cn("animate-rise", DELAYS[index % DELAYS.length])}>
            {group}
          </span>
        ))}
      </span>
      <span className="sr-only">{code.split("").join(" ")}</span>
    </div>
  )
}

export { CodeDisplay }
