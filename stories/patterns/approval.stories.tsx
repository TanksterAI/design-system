import type { Meta, StoryObj } from "@storybook/react-vite"
import type * as React from "react"
import { CircleCheckIcon, CircleXIcon, KeyRoundIcon, OctagonXIcon, TriangleAlertIcon } from "lucide-react"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { submitInStory } from "../support/submit-in-story"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card as Panel, CardContent } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Meter } from "@/components/ui/meter"
import { ActionCard, ActionCardHeader, ActionCardTitle, ActionFact, ActionFacts } from "@/components/tankster/action-card"
import { AiCheck } from "@/components/tankster/ai-check"
import { ClaimQuote } from "@/components/tankster/claim-quote"
import { FactList } from "@/components/tankster/fact-list"
import { Mark } from "@/components/tankster/mark"
import { Outcome } from "@/components/tankster/outcome"
import { CodeBlock, KeyValueTable, ShortId } from "@/components/tankster/request-details"
import { RiskChip } from "@/components/tankster/risk-chip"
import { Step, Steps } from "@/components/tankster/steps"

// A human approval, from the push on the phone to the end: what the MCP front door's approval page is
// built from, and what any product that asks its owner to approve an action reuses (Browser Relay's
// remote control, Keymaster's passkey per write). One screen per moment:
//
//   Waiting      what will happen, in words, first (rule 15): the action card (the server, the risk, the
//                time left, the title as the page's heading, then Effect, Undo, Cost and Asked by); then
//                the agent's reason and the AI check, each labelled as a claim; the exact request,
//                collapsed; the time left; and Approve, Decline and Ask in thumb reach (stacked on a phone)
//   In progress  the decision is recorded: an outcome that cannot be missed, and what happens next
//   Done         the action ran; the tab offers to close itself
//   Failed       the action ran and failed: the danger tone and a failed step
//
// and the variants of the waiting screen: Card (the explaining parts on their own), Card with mismatch
// (the AI check disagrees: a danger Alert above the actions), Ask thread (the owner asked, Claude
// answered, under the card), Unknown operation (nothing describes the request: a generic card, high
// risk, every fact "not known") and History row (how past approvals are listed).
//
// The card is built by the product from the request itself, deterministically: it is the authority.
// The agent's reason and an AI's words are claims, and say so; an AI can add warnings, never take the
// facts' place. Raw requests, JSON and IDs appear only inside the collapsed request details.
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
// offers "Keep open", and says the tab can be closed when the browser refuses to close it. Approve and
// Decline here are type="button": the product wires them (Approve needs its script for the passkey
// anyway); Ask opens its dialog with no script, and its question is a real submit the product may
// take over. Approve is the only primary button on the screen. The copy is an example: the product
// says what its own action is.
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

const INSTANCE = "ocid1.instance.oc1.uk-london-1.anwgiljrz6zkcfqc4bn3xvp5qmdr7wuyhlk2tqfxnj4y3o2ek2q7a"
const DIGEST = "9c1f0b6d2e8a4f7c3b5d1e9a0f2c4b6d8e1a3c5f7b9d0e2a4c6f8b1d3e5a7c9f"

type Kind = "stop" | "terminate" | "unknown"

/** The action card for one of three requests. */
function Action({ kind, level = 1 }: { kind: Kind; level?: 1 | 2 }) {
  const card = {
    stop: { risk: "medium", title: "Stop the server oci-runner-1", effect: "The server shuts down. Anything running on it stops.", undo: ["default", "Start it again (about 2 minutes)."], cost: ["success", "Free"] },
    terminate: { risk: "high", title: "Delete the server oci-runner-1 and its boot volume", effect: "The server and its disk are deleted, with everything on them.", undo: ["danger", "Cannot be undone."], cost: ["success", "Free"] },
    unknown: { risk: "high", title: "Oracle Cloud POST to instances", effect: "Not known: nothing describes this request. Read the request details before you approve.", undo: ["warning", "Not known."], cost: ["warning", "Not known."] },
  }[kind] as { risk: "medium" | "high"; title: string; effect: string; undo: ["default" | "danger" | "warning", string]; cost: ["success" | "warning", string] }
  return (
    <ActionCard aria-labelledby="approval-title">
      <ActionCardHeader>
        <span className="font-semibold text-foreground">Oracle Cloud</span>
        <RiskChip risk={card.risk} />
        <span className="ms-auto">7 min left</span>
      </ActionCardHeader>
      <ActionCardTitle id="approval-title" level={level}>
        {card.title}
      </ActionCardTitle>
      <ActionFacts>
        <ActionFact label="Effect" tone={kind === "unknown" ? "warning" : "default"}>
          {card.effect}
        </ActionFact>
        <ActionFact label="Undo" tone={card.undo[0]}>
          {card.undo[1]}
        </ActionFact>
        <ActionFact label="Cost" tone={card.cost[0]}>
          {card.cost[1]}
        </ActionFact>
        <ActionFact label="Asked by">Claude Code, session 3f2a</ActionFact>
      </ActionFacts>
    </ActionCard>
  )
}

/** The exact request, collapsed: the only place raw requests, JSON and IDs appear. */
function Details({ kind }: { kind: Kind }) {
  const method = kind === "terminate" ? "DELETE" : "POST"
  const query = kind === "stop" ? "?action=STOP" : kind === "terminate" ? "?preserveBootVolume=false" : ""
  return (
    <Collapsible>
      <CollapsibleTrigger>Request details</CollapsibleTrigger>
      <CollapsibleContent>
        <CodeBlock>
          {`${method} https://iaas.uk-london-1.oraclecloud.com/20160918/instances/`}
          {kind === "unknown" ? null : <ShortId value={INSTANCE} />}
          {query}
        </CodeBlock>
        <KeyValueTable caption="Headers" rows={[["if-match", "W/\"a1b2c3\""]]} />
        {kind === "unknown" ? <CodeBlock json={{ compartmentId: INSTANCE.replace("instance", "compartment"), displayName: "runner-2", shape: "VM.Standard.A1.Flex" }} /> : null}
        <p className="m-0 text-xs text-muted-foreground">
          Body digest (SHA-256): <ShortId value={DIGEST} className="font-mono" />
        </p>
      </CollapsibleContent>
    </Collapsible>
  )
}

const REASON = "The runner is stuck on a hung job; stopping and starting it clears the job."

/** The time left and the choice, in thumb reach. Approve is the only primary button. */
function Choice({ id }: { id: string }) {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Meter value={70} aria-label="Time left to decide" />
        <p className="m-0 text-xs text-muted-foreground">Expires at 18:42 UTC, in 7 minutes.</p>
      </div>
      {/* The choice stays in thumb reach while the details scroll past: stacked on a phone (Approve on
          top, each the full width); wider, Approve keeps the full width and Decline and Ask share the
          row beneath it. */}
      <div className="glass sticky bottom-3 z-10 flex flex-col gap-2 rounded-xl p-2 sm:flex-row sm:flex-wrap">
        <Button type="button" size="lg" className="sm:basis-full">
          <KeyRoundIcon />
          Approve with passkey
        </Button>
        <Button type="button" size="lg" variant="outline" className="sm:flex-1">
          Decline
        </Button>
        <Dialog id={id}>
          <DialogTrigger size="lg" variant="secondary" className="sm:flex-1">
            Ask
          </DialogTrigger>
          <DialogContent>
            <form method="post" action="ask" className="grid gap-4" onSubmit={submitInStory}>
              <DialogHeader>
                <DialogTitle>Ask Claude about this action</DialogTitle>
                <DialogDescription>The approval stays open, with the same time left. Nothing runs until you approve.</DialogDescription>
              </DialogHeader>
              <Field>
                <FieldLabel htmlFor={`${id}-question`}>Your question</FieldLabel>
                <Input id={`${id}-question`} name="question" maxLength={500} required aria-describedby={`${id}-question-help`} />
                <FieldDescription id={`${id}-question-help`}>Claude answers on this page. Up to 3 questions.</FieldDescription>
              </Field>
              <DialogFooter>
                <DialogClose size="sm">Cancel</DialogClose>
                <Button type="submit" size="sm" variant="secondary" name="intent" value="ask">
                  Send question
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </>
  )
}

const WARNING = (
  <Alert variant="warning" role="note">
    <TriangleAlertIcon />
    <AlertTitle>Approve only an action you asked for.</AlertTitle>
    <AlertDescription>If an assistant opened this page or is pressing buttons for you, decline.</AlertDescription>
  </Alert>
)

/** The waiting screen around its middle part. */
function Screen({ children }: { children: React.ReactNode }) {
  return (
    <main className="w-full max-w-md" aria-labelledby="approval-title">
      <Panel>
        <CardContent className="flex flex-col gap-4">
          <Header />
          {children}
        </CardContent>
      </Panel>
    </main>
  )
}

/** The screen's AI check, found by its fixed caption (the browser names the figure from it). */
const aiCheck = (root: HTMLElement) => {
  const check = root.querySelector<HTMLElement>("[data-slot=ai-check]")!
  expect(check.querySelector(":scope > figcaption")?.textContent).toBe("AI check: verify against the facts above")
  return check
}

/** What every waiting screen must say, checked in its play function. */
async function leadsWithTheCard(canvasElement: HTMLElement, title: string) {
  const screen = within(canvasElement)
  // The action card comes first, and its title is the page's heading.
  const heading = screen.getByRole("heading", { level: 1 })
  await expect(heading).toHaveTextContent(title)
  const card = screen.getByRole("region", { name: title })
  // Right after the brand line: nothing (no alert, no claim, no request) comes before it.
  await expect(card.previousElementSibling?.querySelector("[data-slot=mark], svg")).toBeTruthy()
  await expect(card.parentElement?.firstElementChild?.nextElementSibling).toBe(card)
  // Raw requests and IDs only inside the collapsed details: no request element, OCID or digest outside it.
  const details = canvasElement.querySelector("details")!
  await expect(details.open).toBe(false)
  for (const raw of canvasElement.querySelectorAll("pre, [data-slot=short-id], [data-slot=key-value-table]")) await expect(details.contains(raw)).toBe(true)
  const outside = canvasElement.cloneNode(true) as HTMLElement
  outside.querySelector("details")!.remove()
  await expect(outside.textContent).not.toMatch(/ocid1\.|[0-9a-f]{32}|\{\s*"/)
  // Claims say whose claim they are.
  for (const claim of canvasElement.querySelectorAll("[data-slot=claim-quote], [data-slot=ai-check]")) {
    await expect(claim.querySelector(":scope > figcaption")?.textContent).toMatch(/^(Claude says why|You asked|Claude answers|AI check: verify against the facts above)$/)
  }
  return screen
}

export const Waiting: Story = {
  render: () => (
    <Screen>
      <Action kind="stop" />
      <p className="m-0 text-sm text-muted-foreground">Claude is waiting for your decision. Approving asks for your passkey and runs this exact request once.</p>
      <ClaimQuote label="Claude says why" source="Claude Code, session 3f2a">
        {REASON}
      </ClaimQuote>
      <AiCheck state="match">
        <p className="m-0">The request stops one server, which is what the reason describes.</p>
      </AiCheck>
      {WARNING}
      <Details kind="stop" />
      <Choice id="ask-waiting" />
    </Screen>
  ),
  play: async ({ canvasElement }) => {
    const screen = await leadsWithTheCard(canvasElement, "Stop the server oci-runner-1")
    await expect(screen.getByRole("button", { name: "Approve with passkey" })).toBeEnabled()
    await expect(screen.getByRole("button", { name: "Decline" })).toBeEnabled()
    await expect(screen.getByRole("meter", { name: "Time left to decide" })).toBeInTheDocument()
    // Approve is the only primary button.
    await expect([...canvasElement.querySelectorAll('[data-slot][data-variant="default"]')].map((b) => b.textContent)).toEqual(["Approve with passkey"])
    // The details open with a tap and show the request.
    await userEvent.click(screen.getByText("Request details"))
    await expect(canvasElement.querySelector("details")!.open).toBe(true)
    await expect(screen.getByRole("table", { name: "Headers" })).toBeInTheDocument()
    // Ask opens its question with no script of ours, and its question is a real submit.
    const ask = screen.getByRole("button", { name: "Ask" })
    await userEvent.click(ask)
    const dialog = await waitFor(() => within(document.body).getByRole("dialog", { name: "Ask Claude about this action" }) as HTMLDialogElement)
    await waitFor(() => expect(dialog).toBeVisible())
    const question = within(dialog).getByRole("textbox", { name: "Your question" })
    await expect(question).toHaveAttribute("maxlength", "500")
    await userEvent.type(question, "Why not restart it instead?")
    await userEvent.click(within(dialog).getByRole("button", { name: "Send question" }))
    await waitFor(() => expect(dialog).not.toBeVisible())
    await expect(dialog.returnValue).toBe("ask")
  },
}

export const Card: Story = {
  render: () => (
    <Screen>
      <Action kind="stop" />
      <ClaimQuote label="Claude says why" source="Claude Code, session 3f2a">
        {REASON}
      </ClaimQuote>
      <AiCheck state="unavailable">
        <p className="m-0 text-muted-foreground">The facts above stand alone.</p>
      </AiCheck>
      <Details kind="stop" />
    </Screen>
  ),
  play: async ({ canvasElement }) => {
    const screen = await leadsWithTheCard(canvasElement, "Stop the server oci-runner-1")
    await expect(screen.getByText("Medium risk")).toBeInTheDocument()
    await expect(aiCheck(canvasElement)).toHaveTextContent("AI check unavailable")
  },
}

export const CardWithMismatch: Story = {
  render: () => (
    <Screen>
      <Action kind="terminate" />
      <ClaimQuote label="Claude says why" source="Claude Code, session 3f2a">
        Restarting the runner clears a stuck job.
      </ClaimQuote>
      <AiCheck state="mismatch">
        <p className="m-0">The reason says restart, but the request deletes the server and its boot volume.</p>
        <ul className="m-0 flex list-disc flex-col gap-1 ps-4">
          <li>Deleting cannot be undone.</li>
          <li>Nothing in the reason needs the disk gone.</li>
        </ul>
      </AiCheck>
      <Details kind="terminate" />
      {/* A mismatch is said above the actions too, where it cannot be scrolled past. */}
      <Alert variant="destructive" role="note">
        <OctagonXIcon />
        <AlertTitle>The AI check does not match the reason.</AlertTitle>
        <AlertDescription>Read the facts above. If they are not what you asked for, decline.</AlertDescription>
      </Alert>
      <Choice id="ask-mismatch" />
    </Screen>
  ),
  play: async ({ canvasElement }) => {
    const screen = await leadsWithTheCard(canvasElement, "Delete the server oci-runner-1 and its boot volume")
    await expect(screen.getByText("High risk")).toBeInTheDocument()
    await expect(screen.getByText("Cannot be undone.").closest("[data-tone]")).toHaveAttribute("data-tone", "danger")
    // The mismatch sits above the choice.
    const alert = screen.getByText("The AI check does not match the reason.").closest("[data-slot=alert]")!
    const approve = screen.getByRole("button", { name: "Approve with passkey" })
    await expect(alert.compareDocumentPosition(approve) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await expect(aiCheck(canvasElement)).toHaveTextContent("Does not match the facts")
  },
}

export const AskThread: Story = {
  render: () => (
    <Screen>
      <Action kind="stop" />
      <ClaimQuote label="Claude says why" source="Claude Code, session 3f2a">
        {REASON}
      </ClaimQuote>
      <AiCheck state="match">
        <p className="m-0">The request stops one server, which is what the reason describes.</p>
      </AiCheck>
      <section className="flex flex-col gap-3" aria-labelledby="thread-title">
        <h2 id="thread-title" className="m-0 font-mono text-xs tracking-widest text-muted-foreground uppercase">
          Your questions (1 of 3)
        </h2>
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          <li className="flex flex-col gap-3">
            <ClaimQuote label="You asked" source="18:37 UTC">
              Why stop it rather than restart it?
            </ClaimQuote>
            <ClaimQuote label="Claude answers" source="Claude Code, session 3f2a, 18:38 UTC">
              A restart keeps the hung process&apos;s memory; a stop and start clears it.
            </ClaimQuote>
          </li>
        </ol>
      </section>
      <Details kind="stop" />
      <Choice id="ask-thread" />
    </Screen>
  ),
  play: async ({ canvasElement }) => {
    const screen = await leadsWithTheCard(canvasElement, "Stop the server oci-runner-1")
    const thread = screen.getByRole("region", { name: "Your questions (1 of 3)" })
    // The question and the answer sit under the card, each labelled with who said it.
    await expect(screen.getByRole("region", { name: "Stop the server oci-runner-1" }).compareDocumentPosition(thread) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await expect(within(thread).getAllByRole("figure").map((f) => f.querySelector("figcaption")?.textContent)).toEqual(["You asked", "Claude answers"])
  },
}

export const UnknownOperation: Story = {
  name: "Unknown operation",
  render: () => (
    <Screen>
      <Action kind="unknown" />
      <ClaimQuote label="Claude says why" empty>
        Claude gave no reason.
      </ClaimQuote>
      <AiCheck state="unavailable" />
      {WARNING}
      <Details kind="unknown" />
      <Choice id="ask-unknown" />
    </Screen>
  ),
  play: async ({ canvasElement }) => {
    const screen = await leadsWithTheCard(canvasElement, "Oracle Cloud POST to instances")
    // An unknown is never shown as safe: high risk, and every fact it cannot know says so.
    await expect(screen.getByText("High risk")).toBeInTheDocument()
    await expect(screen.getAllByText(/^Not known/).length).toBe(3)
  },
}

export const HistoryRow: Story = {
  name: "History row",
  render: () => (
    <main className="w-full max-w-md" aria-labelledby="history-title">
      <Panel>
        <CardContent className="flex flex-col gap-4">
          <Header />
          <h1 id="history-title" className="m-0 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere]">
            Approvals
          </h1>
          <FactList aria-label="The last 30 days">
            {(
              [
                ["Stop the server oci-runner-1", "medium", "Approved at 18:35, done at 18:36", "13 Nov"],
                ["Delete the server oci-runner-1 and its boot volume", "high", "Declined at 18:20: nothing ran", "13 Nov"],
                ["Create the bucket backups-2026", "low", "Expired: nobody decided in 10 minutes", "12 Nov"],
              ] as const
            ).map(([title, risk, outcome, day]) => (
              <li key={title} className="flex flex-col gap-1.5 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-sm font-semibold [overflow-wrap:anywhere]">{title}</span>
                  <RiskChip risk={risk} />
                </div>
                <span className="text-xs text-muted-foreground">
                  Oracle Cloud · {day} · {outcome}
                </span>
              </li>
            ))}
          </FactList>
        </CardContent>
      </Panel>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const rows = within(screen.getByRole("list", { name: "The last 30 days" })).getAllByRole("listitem")
    await expect(rows.length).toBe(3)
    // Each row says what happened and the risk in words, never only in colour; no raw request is kept.
    await expect(rows[1]).toHaveTextContent("High risk")
    await expect(rows[1]).toHaveTextContent("Declined at 18:20: nothing ran")
    await expect(canvasElement.querySelector("pre, [data-slot=short-id]")).toBeNull()
  },
}

export const InProgress: Story = {
  render: () => (
    <main className="w-full max-w-md">
      <Panel>
        <CardContent className="flex flex-col gap-5">
          <Header />
          <div role="status" className="flex flex-col gap-5">
            <Outcome tone="success" level={1} icon={<CircleCheckIcon />} title="Approved">
              Stop the server oci-runner-1, approved at 18:35 UTC with the passkey “Galaxy”.
            </Outcome>
            <Steps aria-label="What happens next" className="glass-inset rounded-xl px-4 py-3">
              <Step state="done">You approved it</Step>
              <Step state="current">Claude picks it up (it checks every 20 to 30 seconds)</Step>
              <Step>The action runs, once</Step>
            </Steps>
          </div>
          <p className="m-0 text-center text-xs text-muted-foreground">You can close this tab: the action runs either way.</p>
        </CardContent>
      </Panel>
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
      <Panel>
        <CardContent className="flex flex-col gap-5">
          <Header />
          <div role="status" className="flex flex-col gap-5">
            <Outcome tone="success" level={1} icon={<CircleCheckIcon />} title="Done">
              Stop the server oci-runner-1 ran at 18:36 UTC.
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
      </Panel>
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
      <Panel>
        <CardContent className="flex flex-col gap-5">
          <Header />
          <div role="status" className="flex flex-col gap-5">
            <Outcome tone="danger" level={1} icon={<CircleXIcon />} title="It failed">
              Stop the server oci-runner-1 ran at 18:36 UTC, and Oracle Cloud answered an error. Claude has the details.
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
      </Panel>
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
