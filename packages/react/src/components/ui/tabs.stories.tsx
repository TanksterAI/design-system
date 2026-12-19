import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs"

const meta = {
  title: "Components/Tabs",
  component: Tabs,
  tags: ["autodocs"],
  args: { defaultValue: "overview" },
} satisfies Meta<typeof Tabs>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: (args) => (
    <Tabs {...args} className="w-[420px]">
      <TabsList aria-label="Product sections">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="evidence">Evidence</TabsTrigger>
        <TabsTrigger value="stage">Stage</TabsTrigger>
      </TabsList>
      <TabsContent value="overview">
        <p className="m-0 text-sm text-muted-foreground">What the product is and who it is for.</p>
      </TabsContent>
      <TabsContent value="evidence">
        <p className="m-0 text-sm text-muted-foreground">What has been shown, and when.</p>
      </TabsContent>
      <TabsContent value="stage">
        <p className="m-0 text-sm text-muted-foreground">Where it sits on the ladder.</p>
      </TabsContent>
    </Tabs>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const overview = canvas.getByRole("tab", { name: "Overview" })
    const evidence = canvas.getByRole("tab", { name: "Evidence" })
    await expect(overview).toHaveAttribute("aria-selected", "true")
    await expect(canvas.getByRole("tabpanel", { name: "Overview" })).toBeVisible()
    await userEvent.click(evidence)
    await expect(evidence).toHaveAttribute("aria-selected", "true")
    await expect(overview).toHaveAttribute("aria-selected", "false")
    await expect(canvas.getByRole("tabpanel", { name: "Evidence" })).toBeVisible()
    // Only the chosen tab is in the Tab order; arrows, Home and End move and choose.
    await expect(overview).toHaveAttribute("tabindex", "-1")
    await userEvent.keyboard("{ArrowRight}")
    await expect(canvas.getByRole("tab", { name: "Stage" })).toHaveAttribute("aria-selected", "true")
    await userEvent.keyboard("{Home}")
    await expect(overview).toHaveAttribute("aria-selected", "true")
  },
}
