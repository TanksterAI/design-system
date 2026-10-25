import type { Meta, StoryObj } from "@storybook/react-vite"
import { ArrowRightIcon, KeyRoundIcon, SettingsIcon, TriangleAlertIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CodeDisplay } from "@/components/tankster/code-display"
import { FactItem, FactList } from "@/components/tankster/fact-list"
import { Mark } from "@/components/tankster/mark"
import { SettingGroup, SettingRow } from "@/components/tankster/setting-row"
import { StatusIndicator } from "@/components/tankster/status-indicator"

// Whole screens composed from the system: what the Browser Relay popup and the MCP front door's
// consent page are built from. Review these for layout and feel; the components have their own pages.
const meta = {
  title: "Patterns/Screens",
  // Each screen brings its own glass.
  parameters: { surface: "none" },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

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
      <div className="glass-inset rounded-xl px-4 py-3.5" role="status">
        <StatusIndicator tone="live" title="Online" detail="Instant wake-up on · syncing on in Claude" />
      </div>
      <SettingGroup>
        <SettingRow label="Relay in this browser" description="Pauses reading and remote control here" defaultChecked />
        <SettingRow label="Read sources" description="AI Mode · read 2 min ago · 13 threads" defaultChecked />
        <SettingRow label="Let Claude control this browser" description="Asks on your phone before risky actions" />
      </SettingGroup>
      <div className="flex gap-2">
        <Button className="flex-1">Sync now</Button>
        <Button variant="outline" className="text-brand-text">
          Unpair
        </Button>
      </div>
      <p className="m-0 font-mono text-[0.6875rem] text-muted-foreground">Activity · AI Mode: read 13, sent 0</p>
    </main>
  ),
}

export const RelayPopupPairing: Story = {
  render: () => (
    <main className="glass flex w-[360px] flex-col gap-4 rounded-2xl p-4">
      <PopupHeader />
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-lg font-semibold">Approve this browser in Claude</h1>
        <p className="m-0 text-sm text-muted-foreground">Claude signs you in with Google before it accepts the code.</p>
      </div>
      <CodeDisplay label="Pairing code" code="K7QM4R2X" />
      <div className="flex items-center justify-between gap-2">
        <Badge variant="warning">Expires in 7 min</Badge>
        <Button size="sm">Copy the message for Claude</Button>
      </div>
    </main>
  ),
}

export const ConsentPage: Story = {
  render: () => (
    <main className="w-[420px]" aria-labelledby="consent-title">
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
