import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible"
import { ActionCard, ActionCardHeader, ActionCardTitle, ActionFact, ActionFacts } from "./action-card"
import { AiCheck } from "./ai-check"
import { ClaimQuote } from "./claim-quote"
import { Evidence } from "./evidence"
import { CodeBlock, KeyValueTable, ShortId, shortenId } from "./request-details"
import { RiskChip } from "./risk-chip"
import { UncertaintyMeter } from "./uncertainty-meter"

// The parts of an approval that explain it (rule 15): the action card first, built by the product from
// the request; the agent's reason and an AI's reading after it, each labelled as a claim; the exact
// request last, collapsed. Patterns/Approval puts them together on a screen.
const meta = {
  title: "Tankster/Approval card",
  tags: ["autodocs"],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const INSTANCE = "ocid1.instance.oc1.uk-london-1.anwgiljrz6zkcfqc4bn3xvp5qmdr7wuyhlk2tqfxnj4y3o2ek2q7a"
const DIGEST = "9c1f0b6d2e8a4f7c3b5d1e9a0f2c4b6d8e1a3c5f7b9d0e2a4c6f8b1d3e5a7c9f"

export const RiskChips: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <RiskChip risk="low" />
      <RiskChip risk="medium" />
      <RiskChip risk="high" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Each risk is said in words, so the colour is never the only signal.
    for (const words of ["Low risk", "Medium risk", "High risk"]) await expect(canvas.getByText(words)).toBeInTheDocument()
  },
}

export const Card: Story = {
  render: () => (
    <ActionCard aria-labelledby="card-title" className="w-[380px]">
      <ActionCardHeader>
        <span className="font-semibold text-foreground">Oracle Cloud</span>
        <RiskChip risk="medium" />
        <span className="ms-auto">7 min left</span>
      </ActionCardHeader>
      <ActionCardTitle id="card-title">Stop the server oci-runner-1</ActionCardTitle>
      <ActionFacts>
        <ActionFact label="Effect">The server shuts down. Anything running on it stops.</ActionFact>
        <ActionFact label="Undo">Start it again (about 2 minutes).</ActionFact>
        <ActionFact label="Cost" tone="success">
          Free
        </ActionFact>
        <ActionFact label="Asked by">Claude Code, session 3f2a</ActionFact>
      </ActionFacts>
    </ActionCard>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("region", { name: "Stop the server oci-runner-1" })).toBeInTheDocument()
    await expect(canvas.getByRole("heading", { level: 2 })).toHaveTextContent("Stop the server oci-runner-1")
    // The facts are a description list: each label is a term, each value its definition.
    const terms = canvas.getAllByRole("term").map((t) => t.textContent)
    await expect(terms).toEqual(["Effect", "Undo", "Cost", "Asked by"])
    await expect(canvas.getByText("Free").closest("[data-tone]")).toHaveAttribute("data-tone", "success")
  },
}

export const CostsMoney: Story = {
  render: () => (
    <ActionCard aria-labelledby="costs-title" className="w-[380px]">
      <ActionCardHeader>
        <span className="font-semibold text-foreground">Oracle Cloud</span>
        <RiskChip risk="high" />
        <span className="ms-auto">9 min left</span>
      </ActionCardHeader>
      <ActionCardTitle id="costs-title">Resize the server oci-runner-1 to 8 cores</ActionCardTitle>
      <ActionFacts>
        <ActionFact label="Effect">The server restarts with 8 cores and 48 GB of memory.</ActionFact>
        <ActionFact label="Undo" tone="warning">
          Partly: resize it back (another restart).
        </ActionFact>
        <ActionFact label="Cost" tone="danger">
          Costs money: beyond the Always Free shape, about £0.10 an hour.
        </ActionFact>
        <ActionFact label="Asked by">Claude Code, session 3f2a</ActionFact>
      </ActionFacts>
    </ActionCard>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Anything that costs money says so in words, in the danger tone; a partial undo in the warning tone.
    await expect(canvas.getByText(/^Costs money/).closest("[data-tone]")).toHaveAttribute("data-tone", "danger")
    await expect(canvas.getByText(/^Partly/).closest("[data-tone]")).toHaveAttribute("data-tone", "warning")
    await expect(canvas.getByText("High risk")).toBeInTheDocument()
  },
}

export const Claims: Story = {
  render: () => (
    <div className="flex w-[380px] flex-col gap-4">
      <ClaimQuote label="Claude says why" source="Claude Code, session 3f2a">
        The runner is stuck on a hung job; stopping and starting it clears the job.
      </ClaimQuote>
      <ClaimQuote label="Claude says why" empty>
        Claude gave no reason.
      </ClaimQuote>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // A claim is a figure captioned by its label (the browser names the figure from it): never mistaken
    // for one of the card's facts.
    const [said, none] = canvas.getAllByRole("figure")
    await expect(said.querySelector(":scope > figcaption")).toHaveTextContent("Claude says why")
    await expect(within(said).getByText(/stopping and starting it/)).toHaveTextContent(/^“.*”$/)
    await expect(none).toHaveTextContent("Claude gave no reason.")
    await expect(none.querySelector("blockquote")).toBeNull()
  },
}

export const AiCheckStates: Story = {
  render: () => (
    <div className="flex w-[380px] flex-col gap-3">
      <AiCheck state="match">
        <p className="m-0">The request stops one server, which is what the reason describes.</p>
      </AiCheck>
      <AiCheck state="partial">
        <p className="m-0">It stops the server, but the reason mentions only the job, not the server.</p>
      </AiCheck>
      <AiCheck state="mismatch">
        <p className="m-0">The reason says restart; the request terminates the server.</p>
        <ul className="m-0 flex list-disc flex-col gap-1 ps-4">
          <li>The boot volume is deleted with it.</li>
        </ul>
      </AiCheck>
      <AiCheck state="unavailable" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const checks = canvas.getAllByRole("figure")
    // Every check carries the same label, whatever its state, and says its state in words.
    for (const check of checks) await expect(check.querySelector(":scope > figcaption")).toHaveTextContent("AI check: verify against the facts above")
    await expect(checks.map((c) => c.dataset.state)).toEqual(["match", "partial", "mismatch", "unavailable"])
    await expect(checks[2]).toHaveTextContent("Does not match the facts")
    await expect(checks[3]).toHaveTextContent("AI check unavailable")
  },
}

export const RequestDetails: Story = {
  render: () => (
    <Collapsible className="w-[380px]">
      <CollapsibleTrigger>Request details</CollapsibleTrigger>
      <CollapsibleContent>
        <CodeBlock>
          {"POST https://iaas.uk-london-1.oraclecloud.com/20160918/instances/"}
          <ShortId value={INSTANCE} />
          {"?action=STOP"}
        </CodeBlock>
        <KeyValueTable caption="Headers" rows={[["if-match", "W/\"a1b2c3\""], ["content-type", "application/json"]]} />
        <CodeBlock json={{ action: "STOP", instanceId: INSTANCE, preserveBootVolume: true }} />
        <p className="m-0 text-xs text-muted-foreground">
          Body digest (SHA-256): <ShortId value={DIGEST} className="font-mono" />
        </p>
      </CollapsibleContent>
    </Collapsible>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const details = canvasElement.querySelector("details")!
    // Collapsed by default: the raw request is one tap away, never in the way.
    await expect(details.open).toBe(false)
    await userEvent.click(canvas.getByText("Request details"))
    await expect(details.open).toBe(true)
    // Pretty-printed JSON, with the long ID shortened in the middle and read out whole.
    const json = canvasElement.querySelectorAll("pre")[1]
    await expect(json.textContent).toContain('"action": "STOP"')
    await expect(json.textContent).toContain(shortenId(INSTANCE))
    await expect(shortenId(INSTANCE)).toBe("ocid1.instance…ek2q7a")
    await expect(within(json).getByText(INSTANCE)).toHaveClass("sr-only")
    // Each copy button says which ID it copies.
    const copies = canvas.getAllByRole("button", { name: `Copy ${shortenId(INSTANCE)}` })
    await expect(copies[0]).toHaveAttribute("data-copy", INSTANCE)
    await expect(canvas.getByRole("button", { name: `Copy ${shortenId(DIGEST)}` })).toHaveAttribute("data-copy", DIGEST)
    // A selection copies the request as it is: the shortened form is not selectable. The panel grows
    // open (Collapsible's motion), so the selection is read once it has finished opening.
    const selection = window.getSelection()!
    const selected = () => {
      const range = document.createRange()
      range.selectNodeContents(canvasElement.querySelector("pre")!)
      selection.removeAllRanges()
      selection.addRange(range)
      return selection.toString().replace(/\s+/g, "")
    }
    await waitFor(() => expect(selected()).toBe(`POSThttps://iaas.uk-london-1.oraclecloud.com/20160918/instances/${INSTANCE}?action=STOP`))
    selection.removeAllRanges()
    await expect(canvas.getByRole("table", { name: "Headers" })).toBeInTheDocument()
    // Nothing scrolls sideways: every block wraps within the panel.
    for (const block of canvasElement.querySelectorAll("pre, table")) await expect(block.scrollWidth).toBeLessThanOrEqual(block.clientWidth + 1)
    await userEvent.click(canvas.getByText("Request details"))
    await expect(details.open).toBe(false)
  },
}

export const UncertaintyLevels: Story = {
  render: () => (
    <div className="flex w-[380px] flex-col gap-4">
      <UncertaintyMeter level="known" />
      <UncertaintyMeter level="partial">
        <ul className="m-0 flex list-disc flex-col gap-1 ps-4">
          <li>Which volumes it detaches</li>
        </ul>
      </UncertaintyMeter>
      <UncertaintyMeter level="unknown">
        <ul className="m-0 flex list-disc flex-col gap-1 ps-4">
          <li>What the operation changes</li>
          <li>Whether it can be undone</li>
        </ul>
      </UncertaintyMeter>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const meters = canvas.getAllByRole("figure")
    await expect(meters).toHaveLength(3)
    // Each says its level in words; the bar only repeats it.
    for (const [meter, words] of [[meters[0], "Known"], [meters[1], "Partly known"], [meters[2], "Not known"]] as const) {
      await expect(meter.querySelector(":scope > figcaption")).toHaveTextContent("What is known about this request")
      await expect(within(meter).getByText(words, { exact: true })).toBeVisible()
      for (const bar of Array.from(meter.querySelectorAll("[aria-hidden='true']"))) await expect(bar.textContent).toBe("")
    }
    // An unknown names what is not known, and is never filled in a success or warning role.
    await expect(within(meters[2]).getByText("Not told by the request:")).toBeVisible()
    await expect(within(meters[2]).getByText("Whether it can be undone")).toBeVisible()
    await expect(meters[2].querySelectorAll(".bg-success, .bg-warning")).toHaveLength(0)
    // A fully known request has nothing to list.
    await expect(within(meters[0]).queryByText("Not told by the request:")).toBeNull()
  },
}

export const EvidenceClaims: Story = {
  render: () => (
    <div className="flex w-[380px] flex-col gap-2">
      <Evidence claim="It detaches a boot volume" field="body.volumeId" value="ocid1.volume.oc1…ab12" />
      <Evidence claim="It targets the production compartment" field="body.compartmentId" value="ocid1.compartment.oc1…9f3c" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const first = canvas.getByText("It detaches a boot volume").closest("summary")!
    const details = first.closest("details")!
    await expect(details).toHaveAttribute("data-slot", "evidence")
    await expect(first).toHaveAccessibleName("It detaches a boot volume")
    // Closed until opened: the field it cites is not on the screen yet.
    await expect(details.open).toBe(false)
    await userEvent.click(first)
    await expect(details.open).toBe(true)
    await expect(within(details).getByText("body.volumeId")).toBeVisible()
    await expect(within(details).getByText("ocid1.volume.oc1…ab12")).toBeVisible()
    await userEvent.click(first)
    await expect(details.open).toBe(false)
  },
}
