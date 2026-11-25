import { cn } from "../../lib/utils.ts"
import { badgeVariants } from "../ui/badge.tsx"

// The badge tones each risk uses: low is the quiet outline (never green: low risk is not "safe"),
// medium the warning tone, high the danger tone. test/contrast.test.ts checks each on every surface
// an approval card sits on.
const RISK_TONE = { low: "outline", medium: "warning", high: "destructive" } as const
const RISK_WORDS = { low: "Low risk", medium: "Medium risk", high: "High risk" } as const

/**
 * How risky an action is, said in words ("High risk"), in the approval card's header beside the
 * server's name and the time left. The colour is never the only signal. An action the product cannot
 * describe is `high`: an unknown is never shown as safe. Children replace the default words.
 */
function RiskChip({
  className,
  risk,
  children,
  ...props
}: React.ComponentProps<"span"> & {
  risk: "low" | "medium" | "high"
}) {
  return (
    <span data-slot="risk-chip" data-risk={risk} className={cn(badgeVariants({ variant: RISK_TONE[risk] }), className)} {...props}>
      {children ?? RISK_WORDS[risk]}
    </span>
  )
}

export { RiskChip }
