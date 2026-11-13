import type { Meta, StoryObj } from "@storybook/react-vite"
import { CircleCheckIcon, CircleXIcon, KeyRoundIcon, TriangleAlertIcon } from "lucide-react"
import { expect, within } from "storybook/test"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Meter } from "@/components/ui/meter"
import { Mark } from "@/components/tankster/mark"
import { Outcome } from "@/components/tankster/outcome"
import { Step, Steps } from "@/components/tankster/steps"

// A human approval, from the push on the phone to the end: what the MCP front door's approval page is
// built from, and what any product that asks its owner to approve an action reuses (Browser Relay's
// remote control, Keymaster's passkey per write). Four screens, one per moment:
//
//   Waiting      what is asked, exactly, with the time left, and Approve / Decline in thumb reach
//                (stacked on a phone)
//   In progress  the decision is recorded: an outcome that cannot be missed, and what happens next
//   Done         the action ran; the tab offers to close itself
//   Failed       the action ran and failed: the danger tone and a failed step
//
// A page swaps one screen for the next in place. After the press, it moves focus to the outcome's
// heading (Outcome's title has tabindex="-1"): that is what a screen reader announces, because a
// live region that arrives already filled is often not read. The outcome and the steps sit in a
// role="status" region that then stays put, and the page updates the heading, the description and
// the steps in place (replacing them would drop the focus), so the later changes nobody pressed for
// (In progress to Done or Failed) are announced. Declined and expired use the In progress layout with
// the Outcome's neutral and warning tones and no steps still to come (see Tankster/Outcome).
//
// A final screen may close its tab by itself, but never quickly: it counts down from 20 seconds
// (WCAG 2.2.1, Timing Adjustable). The warning is one fixed sentence inside the status region, so it
// is announced with the outcome; the countdown on screen, outside it, ticks without being read out. It
// offers "Keep open", and says the tab can be closed when the browser refuses to close it. The
// buttons here are type="button": the product wires them (Approve needs its script for the passkey
// anyway). The copy is an example: the product says what its own action is.
const meta = {
  title: "Patterns/Approval",
  // Each screen brings its own glass.
  parameters: { surface: "none" },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

function Header() {
  return (
    <div className="flex items-center gap-2">
      <Mark className="size-6" />
      <span className="flex-1 text-sm font-semibold">Tankster AI</span>
      <Badge variant="outline" className="font-mono tracking-widest uppercase">
        Approval
      </Badge>
    </div>
  )
}

export const Waiting: Story = {
  render: () => (
    <main className="w-full max-w-md" aria-labelledby="approval-title">
      <Card>
        <CardContent className="flex flex-col gap-4">
          <Header />
          <h1 id="approval-title" className="m-0 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere]">
            Approve a coolify action?
          </h1>
          <p className="m-0 text-sm text-muted-foreground">Claude is waiting for your decision. Approving asks for your passkey and runs this action once.</p>
          <Alert variant="warning" role="note">
            <TriangleAlertIcon />
            <AlertTitle>Approve only an action you asked for.</AlertTitle>
            <AlertDescription>If an assistant opened this page or is pressing buttons for you, decline.</AlertDescription>
          </Alert>
          <section className="flex flex-col gap-3" aria-labelledby="approval-action">
            <h2 id="approval-action" className="m-0 font-mono text-base font-semibold [overflow-wrap:anywhere]">
              application delete
            </h2>
            <p className="glass-inset m-0 rounded-xl px-4 py-3 text-sm [overflow-wrap:anywhere]">Delete the application “api” in production, with its volumes? This cannot be undone.</p>
            <h3 className="m-0 font-mono text-xs tracking-widest text-muted-foreground uppercase">Arguments</h3>
            <pre className="glass-inset m-0 rounded-xl px-4 py-3 font-mono text-xs whitespace-pre-wrap [overflow-wrap:anywhere]">
              {'{\n  "action": "delete",\n  "delete_volumes": true,\n  "uuid": "nycdpoi7s6hh1dhpfx3trlmp"\n}'}
            </pre>
          </section>
          <div className="flex flex-col gap-1.5">
            <Meter value={70} aria-label="Time left to decide" />
            <p className="m-0 text-xs text-muted-foreground">Expires at 18:42 UTC, in 7 minutes.</p>
          </div>
          {/* On a phone the choice stays in thumb reach while the arguments scroll past, stacked
              (Approve on top, each the full width) where the two do not fit side by side. */}
          <div className="glass sticky bottom-3 z-10 flex flex-col gap-2 rounded-xl p-2 sm:flex-row">
            <Button type="button" size="lg" className="sm:flex-1">
              <KeyRoundIcon />
              Approve with passkey
            </Button>
            <Button type="button" size="lg" variant="outline">
              Decline
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Approve a coolify action?")
    await expect(screen.getByRole("button", { name: "Approve with passkey" })).toBeEnabled()
    await expect(screen.getByRole("button", { name: "Decline" })).toBeEnabled()
    await expect(screen.getByRole("meter", { name: "Time left to decide" })).toBeInTheDocument()
  },
}

export const InProgress: Story = {
  render: () => (
    <main className="w-full max-w-md">
      <Card>
        <CardContent className="flex flex-col gap-5">
          <Header />
          <div role="status" className="flex flex-col gap-5">
            <Outcome tone="success" level={1} icon={<CircleCheckIcon />} title="Approved">
              coolify · application delete with volumes, approved at 18:35 UTC with the passkey “Galaxy”.
            </Outcome>
            <Steps aria-label="What happens next" className="glass-inset rounded-xl px-4 py-3">
              <Step state="done">You approved it</Step>
              <Step state="current">Claude picks it up (it checks every 20 to 30 seconds)</Step>
              <Step>The action runs, once</Step>
            </Steps>
          </div>
          <p className="m-0 text-center text-xs text-muted-foreground">You can close this tab: the action runs either way.</p>
        </CardContent>
      </Card>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Approved")
    await expect(screen.getByRole("status")).toHaveTextContent("Done: You approved it")
    await expect(screen.queryByRole("button")).toBeNull()
  },
}

export const Done: Story = {
  render: () => (
    <main className="w-full max-w-md">
      <Card>
        <CardContent className="flex flex-col gap-5">
          <Header />
          <div role="status" className="flex flex-col gap-5">
            <Outcome tone="success" level={1} icon={<CircleCheckIcon />} title="Done">
              coolify · application delete with volumes ran at 18:36 UTC.
            </Outcome>
            <Steps aria-label="What happened" className="glass-inset rounded-xl px-4 py-3">
              <Step state="done">You approved it</Step>
              <Step state="done">Claude picked it up</Step>
              <Step state="done">The action ran</Step>
            </Steps>
            <p className="sr-only">This tab closes by itself in 20 seconds unless you press Keep open.</p>
          </div>
          <div className="glass-inset flex items-center justify-between gap-3 rounded-xl px-4 py-3">
            <p className="m-0 text-sm">Closing this tab in 20 seconds.</p>
            <Button type="button" size="sm" variant="outline">
              Keep open
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Done")
    await expect(screen.getByRole("button", { name: "Keep open" })).toBeEnabled()
    // The countdown on screen is not read out every second; the warning is said once, with the outcome.
    await expect(screen.getByText("Closing this tab in 20 seconds.").closest("[aria-live], [role='status']")).toBeNull()
    await expect(screen.getByRole("status")).toHaveTextContent("This tab closes by itself in 20 seconds unless you press Keep open.")
    // The heading can take focus from the page's script, and is never in the tab order.
    await expect(screen.getByRole("heading", { level: 1 })).toHaveAttribute("tabindex", "-1")
  },
}

export const Failed: Story = {
  render: () => (
    <main className="w-full max-w-md">
      <Card>
        <CardContent className="flex flex-col gap-5">
          <Header />
          <div role="status" className="flex flex-col gap-5">
            <Outcome tone="danger" level={1} icon={<CircleXIcon />} title="It failed">
              coolify · application delete with volumes ran at 18:36 UTC, and Coolify answered an error. Claude has the details.
            </Outcome>
            <Steps aria-label="What happened" className="glass-inset rounded-xl px-4 py-3">
              <Step state="done">You approved it</Step>
              <Step state="done">Claude picked it up</Step>
              <Step state="failed">The action ran</Step>
            </Steps>
            <p className="sr-only">This tab closes by itself in 20 seconds unless you press Keep open.</p>
          </div>
          <div className="glass-inset flex items-center justify-between gap-3 rounded-xl px-4 py-3">
            <p className="m-0 text-sm">Closing this tab in 20 seconds.</p>
            <Button type="button" size="sm" variant="outline">
              Keep open
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("It failed")
    // The failure is said in words in the steps too, never only in colour.
    await expect(screen.getByRole("status")).toHaveTextContent("Failed: The action ran")
    await expect(screen.getByRole("status")).toHaveTextContent("This tab closes by itself in 20 seconds unless you press Keep open.")
    await expect(screen.getByRole("button", { name: "Keep open" })).toBeEnabled()
  },
}
