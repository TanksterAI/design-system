import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { ActionCard, ActionCardHeader, ActionCardTitle, ActionFact, ActionFacts } from "./action-card"
import { AskPanel } from "./ask-panel"

// The owner's questions under an approval: the question is theirs, the answer is the agent's claim, and the
// field says what is left. Products post the question to their approval page with their own passkey step.
const meta = {
  title: "Tankster/Ask panel",
  tags: ["autodocs"],
  parameters: { surface: "none" },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const ACTION = (
  <ActionCard>
    <ActionCardHeader>
      <ActionCardTitle id="ask-card-title" level={2}>
        Stop all apps on oci-runner-1
      </ActionCardTitle>
      <ActionFacts>
        <ActionFact label="Cost" tone="success">
          Free
        </ActionFact>
      </ActionFacts>
    </ActionCardHeader>
  </ActionCard>
)

export const NoQuestionsYet: Story = {
  render: () => (
    <div className="flex w-[420px] flex-col gap-6">
      {ACTION}
      <AskPanel heading="Ask about this request" exchanges={[]} remaining={3} action="/oci-runner/approvals/a1b2" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("heading", { name: "Ask about this request" })).toBeInTheDocument()
    // The field is named by its label and says what is left, so the count is not only in a colour.
    await expect(canvas.getByRole("textbox", { name: "Your question" })).toHaveAttribute("maxlength", "300")
    await expect(canvas.getByRole("textbox", { name: "Your question" })).toHaveAccessibleDescription(/3 questions left/)
    await expect(canvas.getByRole("button", { name: "Ask" })).toHaveAttribute("type", "submit")
    await expect(canvas.getByRole("textbox", { name: "Your question" })).toHaveAccessibleDescription(/does not approve or refuse this request/)
    // The panel is a landmark named by its own heading.
    await expect(canvas.getByRole("region", { name: "Ask about this request" })).toBeInTheDocument()
  },
}

export const AnsweredAndWaiting: Story = {
  render: () => (
    <div className="flex w-[420px] flex-col gap-6">
      {ACTION}
      <AskPanel
        heading="Ask about this request"
        exchanges={[
          { question: "Which apps will stop?", answer: "Three: the Sentry relay, the Incident Bridge and the blog." },
          { question: "Will the database stop too?" },
        ]}
        remaining={1}
        answerSource="Claude Code, session 3f2a"
        action="/oci-runner/approvals/a1b2"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // The owner's words are quoted as theirs and the answer is labelled as the agent's claim.
    await expect(canvas.getAllByText("You asked")).toHaveLength(2)
    await expect(canvas.getByText("The agent says")).toBeInTheDocument()
    await expect(canvas.getByText("Waiting for an answer.")).toBeInTheDocument()
    await expect(canvas.getByRole("textbox", { name: "Your question" })).toHaveAccessibleDescription(/One question left/)
  },
}

export const LimitReached: Story = {
  render: () => (
    <div className="flex w-[420px] flex-col gap-6">
      {ACTION}
      <AskPanel
        heading="Ask about this request"
        exchanges={[
          { question: "Which apps?", answer: "The blog." },
          { question: "Is it reversible?", answer: "Yes, by a restart." },
          { question: "Anything else?", answer: "No." },
        ]}
        remaining={0}
        action="/oci-runner/approvals/a1b2"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // No field at the limit: the words say why, and nothing is offered that would be refused.
    await expect(canvas.queryByRole("textbox")).toBeNull()
    await expect(canvas.getByText("No questions are left for this request.")).toBeInTheDocument()
  },
}

export const Refused: Story = {
  render: () => (
    <div className="flex w-[420px] flex-col gap-6">
      {ACTION}
      <AskPanel
        heading="Ask about this request"
        exchanges={[]}
        remaining={3}
        action="/oci-runner/approvals/a1b2"
        error="The question is still open. Wait for the answer before you ask again."
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const field = canvas.getByRole("textbox", { name: "Your question" })
    // The error is announced, and the field is wired to it, not only coloured.
    await expect(field).toHaveAttribute("aria-invalid", "true")
    await expect(field).toHaveAccessibleDescription(/still open/)
    await expect(canvas.getByRole("alert")).toHaveTextContent("still open")
  },
}

// Every fixed sentence in the product's own words, under a card whose heading is the page's level 2.
export const InTheProductsWords: Story = {
  render: () => (
    <div className="flex w-[420px] flex-col gap-6">
      {ACTION}
      <AskPanel
        id="ask-runner"
        level={3}
        heading="Questions before you decide"
        exchanges={[{ question: "Which apps will stop?" }]}
        remaining={2}
        action="/oci-runner/approvals/a1b2"
        askingNote="The request stays open until you decide."
        waitingLabel="The agent has not answered yet."
        remainingLabel={(remaining) => `You can ask ${remaining} more.`}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("heading", { level: 3, name: "Questions before you decide" })).toBeInTheDocument()
    await expect(canvas.getByRole("region", { name: "Questions before you decide" })).toHaveAttribute("id", "ask-runner")
    await expect(canvas.getByText("The agent has not answered yet.")).toBeInTheDocument()
    await expect(canvas.getByRole("textbox", { name: "Your question" })).toHaveAccessibleDescription(/stays open until you decide\. You can ask 2 more\./)
  },
}
