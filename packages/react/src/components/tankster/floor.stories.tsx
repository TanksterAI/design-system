import type { Meta, StoryObj } from "@storybook/react-vite"
import * as React from "react"
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test"

import { Button } from "../ui/button"
import {
  BudgetItem,
  BudgetRibbon,
  CommandBar,
  ContextPane,
  FloorCell,
  FloorCorner,
  FloorGrid,
  FloorLine,
  FloorStation,
  LineStrip,
  Plan,
  PlanStep,
  Scrubber,
  WorkToken,
} from "./floor"

const meta = {
  title: "Tankster/Floor",
  component: FloorGrid,
  tags: ["autodocs"],
} satisfies Meta<typeof FloorGrid>

export default meta
type Story = StoryObj<typeof meta>

function ChoosableTokens() {
  const [chosen, setChosen] = React.useState<string | null>(null)
  const tokens = [
    { id: "a", repo: "ci-control-room", number: "#7", status: "38 min", state: "held" },
    { id: "b", repo: "agent-os", number: "#62", status: "22 min in", state: "working" },
    { id: "c", repo: "rhapsode", number: "#20", status: "9 min", state: "waiting" },
    { id: "d", repo: "mcp-workers", number: "#98", status: "15:20", state: "done" },
    { id: "e", repo: "Launch drafts", status: "6 h", state: "held" },
  ] as const
  return (
    <div className="grid w-[420px] grid-cols-2 gap-2">
      {tokens.map((t) => (
        <WorkToken
          key={t.id}
          repo={t.repo}
          number={"number" in t ? t.number : undefined}
          status={t.status}
          state={t.state}
          station="Verify"
          selected={chosen === t.id}
          onClick={() => setChosen(chosen === t.id ? null : t.id)}
        />
      ))}
    </div>
  )
}

// Every state says its word first, so colour only repeats it; a chosen token is pressed.
export const Tokens: Story = {
  args: { stations: 1 },
  render: () => <ChoosableTokens />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const held = canvas.getByRole("button", { name: /^Held\s+ci-control-room\s*#7\s+38 min\s+at Verify$/ })
    await expect(held).toHaveAttribute("aria-pressed", "false")
    await userEvent.click(held)
    await expect(held).toHaveAttribute("aria-pressed", "true")
    await expect(canvas.getByRole("button", { name: /^Agent working\s+agent-os/ })).toHaveAttribute("aria-pressed", "false")
    await userEvent.click(held)
    await expect(held).toHaveAttribute("aria-pressed", "false")
    // The state is a visible word, not only a colour.
    await expect(within(held).getByText("Held", { exact: true })).toBeVisible()
    // The mark is decoration: the words carry the state.
    for (const mark of Array.from(canvasElement.querySelectorAll('[data-slot="work-token-mark"]'))) {
      await expect(mark).toHaveAttribute("aria-hidden", "true")
    }
  },
}

// Two lines through five stations; Heal does not run yet, so its column is dashed and empty.
export const Grid: Story = {
  args: { stations: 5 },
  render: () => (
    <div className="w-[960px]">
      <FloorGrid stations={5} aria-label="The floor">
        <FloorCorner />
        <FloorStation name="Claim" meta="1 waiting · 9 min" />
        <FloorStation name="Build" meta="1 · 22 min" agents={["agent-os session"]} />
        <FloorStation name="Verify" meta="2 · oldest 38 min" gate="1 held" agents={["CI router"]} />
        <FloorStation name="Review" meta="3 · oldest 1 h 12 min" agents={["ai-review"]} />
        <FloorStation name="Heal" meta="Not running yet" running={false} />
        <FloorLine name="Software" state="5 moving, 1 held" />
        <FloorCell>
          <WorkToken repo="rhapsode" number="#20" status="9 min" state="waiting" station="Claim" />
        </FloorCell>
        <FloorCell>
          <WorkToken repo="agent-os" number="#62" status="22 min in" state="working" station="Build" />
        </FloorCell>
        <FloorCell>
          <WorkToken repo="ci-control-room" number="#7" status="38 min" state="held" station="Verify" />
          <WorkToken repo="tankster-infra" number="#41" status="Running" station="Verify" />
        </FloorCell>
        <FloorCell>
          <WorkToken repo="skills-factory" number="#3" status="Reviewed" station="Review" />
        </FloorCell>
        <FloorCell running={false} />
        <FloorLine name="Media" state="Console live" />
        <FloorCell note="Nothing queued" />
        <FloorCell note="Idle" />
        <FloorCell note="Idle" />
        <FloorCell note="Idle" />
        <FloorCell running={false} />
      </FloorGrid>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // The scrolling box is a named region a keyboard can reach.
    const region = canvas.getByRole("region", { name: "The floor" })
    await expect(region).toHaveAttribute("tabindex", "0")
    // A station that does not run says so in words, and its cells hold nothing.
    await expect(canvas.getByText("Not running yet")).toBeVisible()
    const off = canvasElement.querySelectorAll('[data-slot="floor-cell"][data-running="false"]')
    await expect(off).toHaveLength(2)
    for (const cell of Array.from(off)) await expect(cell.textContent).toBe("")
    // A held gate is said in words, for sight and for screen readers.
    await expect(canvas.getByText("Held gate:")).toBeInTheDocument()
    await expect(canvas.getAllByRole("list", { name: "Agents here" })).toHaveLength(3)
    await expect(canvas.getAllByRole("button")).toHaveLength(5)
  },
}

// A line at a glance on a phone: the segments only repeat the words under them.
export const LineStrips: Story = {
  args: { stations: 1 },
  render: () => (
    <div className="flex w-[340px] flex-col gap-4">
      <LineStrip segments={["moving", "off", "off", "moving", "held", "held", "moving", "held", "off"]} label="Held at Verify (#7) and Review (#61)" />
      <LineStrip segments={["idle", "off", "off", "off", "off", "held", "off", "off", "off"]} label="Launch drafts wait for your reading" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText("Held at Verify (#7) and Review (#61)")).toBeVisible()
    const bars = canvasElement.querySelectorAll('[data-slot="line-strip"] > [aria-hidden="true"]')
    await expect(bars).toHaveLength(2)
    for (const bar of Array.from(bars)) await expect(bar.textContent).toBe("")
    await expect(bars[0].children).toHaveLength(9)
  },
}

// The next wall leads, in words; each meter's name carries its state word, never only its colour.
export const Budgets: Story = {
  args: { stations: 1 },
  render: () => (
    <BudgetRibbon className="w-[640px]" title="Budgets before the wall" wall={<><strong>Next wall:</strong> KV reads, at about 21:00 if today's rate holds.</>}>
      <BudgetItem name="CI minutes" state="Amber" value={72} tone="warning" detail="1,640 of 2,280" />
      <BudgetItem name="KV reads" state="Amber" value={61} tone="warning" detail="61k of 100k today" />
      <BudgetItem name="DO rows" state="Fine" value={8} detail="8.2k of 100k today" />
      <BudgetItem name="Claude API" state="£0" value={0} tone="primary" detail="£0 of £100" />
    </BudgetRibbon>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("region", { name: "Budgets before the wall" })).toBeVisible()
    await expect(canvas.getByRole("meter", { name: "KV reads: 61% used, Amber" })).toHaveAttribute("value", "61")
    await expect(canvas.getByRole("meter", { name: "Claude API: 0% used, £0" })).toBeVisible()
    const list = canvas.getByRole("list", { name: "Budgets before the wall" })
    await expect(list).toHaveAttribute("tabindex", "0")
    await expect(within(list).getAllByRole("listitem")).toHaveLength(4)
  },
}

function ReplayControl() {
  const [at, setAt] = React.useState(72)
  const minutes = Math.round((at / 100) * (17 * 60 + 49))
  const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`
  return (
    <div className="flex w-[420px] flex-col gap-2">
      <Scrubber label="Time today, 00:00 to now" valueText={time} value={at} onChange={(e) => setAt(Number(e.currentTarget.value))} />
      <p className="m-0 text-xs text-muted-foreground">Read only: actions are off while you replay.</p>
    </div>
  )
}

// The time the replay stands at is shown and read as the input's value text.
export const Replay: Story = {
  args: { stations: 1 },
  render: () => <ReplayControl />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const slider = canvas.getByRole("slider", { name: "Time today, 00:00 to now" })
    await expect(slider).toHaveAttribute("aria-valuetext", "12:50")
    await expect(canvas.getByText("12:50", { selector: "output" })).toBeVisible()
    fireEvent.change(slider, { target: { value: "50" } })
    await waitFor(() => expect(slider).toHaveAttribute("aria-valuetext", "08:55"))
    await expect(canvas.getByText("08:55", { selector: "output" })).toBeVisible()
  },
}

function AskAndPlan() {
  const [asked, setAsked] = React.useState("")
  const [planned, setPlanned] = React.useState(false)
  return (
    <ContextPane aria-labelledby="pane-h" className="w-[560px]">
      <CommandBar
        label="Tell the Foreman"
        placeholder="Ask why something is stuck, or say what you want done"
        submitLabel="Make a plan"
        hint="Plans use only catalogued actions. Every write asks for your passkey."
        inputProps={{ value: asked, onChange: (e) => setAsked(e.currentTarget.value) }}
        onSubmit={(e) => {
          e.preventDefault()
          setPlanned(true)
        }}
      >
        <Button variant="outline" size="sm" onClick={() => setAsked("Unstick everything held over 30 min")}>
          Unstick everything held over 30 min
        </Button>
      </CommandBar>
      <h2 id="pane-h" className="m-0 text-base font-semibold">
        {planned ? "Plan: unstick held work" : "Needs you"}
      </h2>
      {planned ? (
        <Plan aria-labelledby="pane-h">
          <PlanStep kind="write" facts="Free · undo: cancel the new run">
            Re-run ci-gate on ci-control-room #7
          </PlanStep>
          <PlanStep kind="yours" facts="Publishing stays with you">
            Read the two launch drafts
          </PlanStep>
          <PlanStep kind="unavailable" facts="Needs Agent OS control, once its worker runs">
            Hold new claims on the Growth line
          </PlanStep>
        </Plan>
      ) : (
        <p className="m-0 text-sm text-muted-foreground">Ask the Foreman, and its plan appears here.</p>
      )}
    </ContextPane>
  )
}

// The command bar is a real form; the plan appears in the pane, each step's kind said in words.
export const AskForAPlan: Story = {
  args: { stations: 1 },
  render: () => <AskAndPlan />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("complementary", { name: "Needs you" })).toBeVisible()
    const box = canvas.getByRole("textbox", { name: "Tell the Foreman" })
    await expect(box).toHaveAccessibleDescription("Plans use only catalogued actions. Every write asks for your passkey.")
    await userEvent.click(canvas.getByRole("button", { name: "Unstick everything held over 30 min" }))
    await expect(box).toHaveValue("Unstick everything held over 30 min")
    await userEvent.click(canvas.getByRole("button", { name: "Make a plan" }))
    const plan = await canvas.findByRole("list", { name: "Plan: unstick held work" })
    const steps = within(plan).getAllByRole("listitem")
    await expect(steps).toHaveLength(3)
    await expect(steps[0]).toHaveTextContent("Write · passkey")
    await expect(steps[1]).toHaveTextContent("Yours")
    await expect(steps[2]).toHaveTextContent("Not available yet")
    // The plan numbers itself: each step increments the plan counter, so the third shows 3.
    await expect(getComputedStyle(steps[2]).counterIncrement).toBe("plan 1")
    await expect(getComputedStyle(plan).counterReset).toBe("plan 0")
  },
}
