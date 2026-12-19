import type { Meta, StoryObj } from "@storybook/react-vite"
import { ArrowRightIcon, KeyRoundIcon, SettingsIcon, TriangleAlertIcon } from "lucide-react"
import { expect } from "storybook/test"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Meter } from "@/components/ui/meter"
import { CodeDisplay } from "@/components/tankster/code-display"
import { FactItem, FactList } from "@/components/tankster/fact-list"
import { Mark } from "@/components/tankster/mark"
import { SettingGroup, SettingRow } from "@/components/tankster/setting-row"
import { StatusIndicator } from "@/components/tankster/status-indicator"
import { Step, Steps } from "@/components/tankster/steps"

import budgets from "../../budgets.json"
import { submitInStory } from "../support/submit-in-story"

// Whole screens composed from the system: what the Browser Relay popup and the MCP front door's
// consent page are built from. Review these for layout and feel; the components have their own pages.
const meta = {
  title: "Patterns/Screens",
  // Each screen brings its own glass.
  parameters: { surface: "none" },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

// Chrome caps an extension popup at 800 x 600 px; the popup is 360 px wide, so its height is the budget
// (budgets.json; test/browser/recipes.browser.test.ts checks the recipes against it too).
const { popup: POPUP } = budgets.limits

async function fitsThePopup(canvasElement: HTMLElement) {
  const popup = canvasElement.querySelector("main")!
  await expect(popup.getBoundingClientRect().width).toBeLessThanOrEqual(POPUP.widthPx)
  await expect(popup.getBoundingClientRect().height).toBeLessThanOrEqual(POPUP.maxHeightPx)
}

function PopupHeader() {
  return (
    <div className="flex items-center gap-3">
      <Mark className="size-7" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-[0.9375rem] font-semibold">Browser Relay</span>
        <span className="font-mono text-[0.6875rem] text-muted-foreground">Always-on browser · 0.4.0</span>
      </div>
      <Button variant="ghost" size="icon-sm" aria-label="Settings">
        <SettingsIcon />
      </Button>
    </div>
  )
}

export const RelayPopupOnline: Story = {
  render: () => (
    <main className="glass flex w-[360px] flex-col gap-3 rounded-2xl p-4">
      <PopupHeader />
      {/* aria-atomic="false": a change to the wake line is read alone, not the whole card again. Never put buttons inside a live region. */}
      <div className="glass-inset rounded-xl px-4 py-3.5" role="status" aria-atomic="false">
        <StatusIndicator tone="live" title="Online" detail="Instant wake-up on · syncing on in Claude" />
      </div>
      <SettingGroup>
        <SettingRow label="Relay in this browser" description="Pauses reading and remote control here" defaultChecked />
        <SettingRow label="Read sources" description="AI Mode · read 2 min ago · 13 threads" defaultChecked />
        <SettingRow label="Let Claude control this browser" description="Asks on your phone before risky actions" defaultChecked />
      </SettingGroup>
      <div className="flex items-start gap-2">
        <Badge orbit>Waiting for Claude</Badge>
        <p className="m-0 text-xs text-muted-foreground">Claude is driving this browser. You approve risky steps on your phone.</p>
      </div>
      <div className="flex gap-2">
        <Button className="flex-1">Sync now</Button>
        <Dialog id="popup-unpair">
          <DialogTrigger variant="destructive">Unpair</DialogTrigger>
          <DialogContent className="max-w-[300px]">
            {/* The action is a real submit, the safe choice only closes: see the Dialog's Confirm story. */}
            <form method="post" action="/unpair" className="grid gap-4" onSubmit={submitInStory}>
              <DialogHeader>
                <DialogTitle>Unpair this browser?</DialogTitle>
                <DialogDescription>It stops syncing and can't be controlled until you pair it again.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose size="sm" autoFocus>
                  Keep it
                </DialogClose>
                <Button type="submit" size="sm" variant="destructive-solid" name="intent" value="unpair">
                  Unpair
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      <p className="m-0 font-mono text-[0.6875rem] text-muted-foreground">Activity · AI Mode: read 13, sent 0</p>
    </main>
  ),
  play: async ({ canvasElement }) => fitsThePopup(canvasElement),
}

export const RelayPopupPairing: Story = {
  render: () => (
    <main className="glass flex w-[360px] flex-col gap-4 rounded-2xl p-4">
      <PopupHeader />
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-lg font-semibold">Approve this browser in Claude</h1>
        <p className="m-0 text-sm text-muted-foreground">Claude signs you in with Google before it accepts the code.</p>
      </div>
      <div className="flex flex-col gap-3">
        <CodeDisplay label="Pairing code" code="K7QM4R2X" />
        <Meter value={70} aria-label="Time left on the code" />
      </div>
      <div className="flex items-center justify-between gap-2">
        <Badge variant="warning">Expires in 7 min</Badge>
        <Button size="sm">Copy the message for Claude</Button>
      </div>
      <Steps>
        <Step state="done">Copy the message</Step>
        <Step state="current">Send it to Claude in any chat</Step>
        <Step>Sign in with Google when Claude asks</Step>
      </Steps>
    </main>
  ),
  play: async ({ canvasElement }) => fitsThePopup(canvasElement),
}

export const ConsentPage: Story = {
  render: () => (
    <main className="w-full max-w-[420px]" aria-labelledby="consent-title">
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Mark className="size-6" />
            <span className="flex-1 text-sm font-semibold">Tankster AI</span>
            <Badge variant="outline" className="font-mono tracking-widest uppercase">
              Connector
            </Badge>
          </div>
          <h1 id="consent-title" className="m-0 text-2xl font-semibold tracking-tight">
            Allow Claude to connect?
          </h1>
          <p className="m-0 text-sm text-muted-foreground">
            <strong className="font-semibold text-foreground">Claude</strong> is asking to use{" "}
            <strong className="font-semibold text-foreground">browser-relay/mcp</strong> for you.
          </p>
          <FactList>
            <FactItem tone="warning" icon={<TriangleAlertIcon />} title="This app registered itself">
              Its name is not verified: anyone can call an app Claude.
            </FactItem>
            <FactItem icon={<ArrowRightIcon />} title="Access goes to claude.ai">
              The sign-in result goes only to this allowlisted address.
            </FactItem>
            <FactItem icon={<KeyRoundIcon />} title="Google sign-in comes next">
              Only the owner's account is accepted.
            </FactItem>
          </FactList>
          <form method="post" className="flex gap-2">
            <Button type="submit" name="decision" value="approve" size="lg" className="flex-1">
              Allow
            </Button>
            <Button type="submit" name="decision" value="deny" size="lg" variant="outline">
              Deny
            </Button>
          </form>
          <p className="m-0 text-center font-mono text-xs text-muted-foreground">Private MCP front door</p>
        </CardContent>
      </Card>
    </main>
  ),
}
