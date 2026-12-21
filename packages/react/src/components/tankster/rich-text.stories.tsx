import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { ActionFact, ActionFacts } from "./action-card"
import { RichText } from "./rich-text"

const meta = {
  title: "Tankster/RichText",
  component: RichText,
  tags: ["autodocs"],
} satisfies Meta<typeof RichText>

export default meta
type Story = StoryObj<typeof meta>

// What an approval's Grants fact looks like: each policy statement its own list item, not one run-on
// line with the next number stuck to the end of the last. The product builds these elements from text.
export const NumberedList: Story = {
  render: () => (
    <div className="w-[480px]">
      <ActionFacts>
        <ActionFact label="Grants">
          <RichText>
            <ol>
              <li>Allow group Admins to manage all-resources in tenancy</li>
              <li>Allow group Developers to read instances in compartment dev</li>
              <li>Allow group Developers to use virtual-network-family in compartment dev</li>
            </ol>
          </RichText>
        </ActionFact>
      </ActionFacts>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const items = within(canvasElement).getAllByRole("listitem")
    await expect(items).toHaveLength(3)
    await expect(within(canvasElement).getByRole("list").tagName).toBe("OL")
  },
}

// Paragraphs, a bulleted list, bold and inline code in one value.
export const Mixed: Story = {
  render: () => (
    <div className="w-[480px]">
      <RichText>
        <p>
          This changes <strong>two</strong> settings on <code>oci-runner-1</code>.
        </p>
        <ul>
          <li>
            Shape: <code>VM.Standard.A1.Flex</code>, 4 cores, up from 2.
          </li>
          <li>Boot volume: kept.</li>
        </ul>
        <p>Nothing is deleted.</p>
      </RichText>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(2)
    await expect(canvasElement.querySelectorAll("code")).toHaveLength(2)
  },
}

// A long unbroken value wraps inside the card instead of widening the page.
export const LongWord: Story = {
  render: () => (
    <div className="w-[320px]">
      <RichText>
        <p>
          <code>ocid1.instance.oc1.uk-london-1.anuwgljtq3yy5vqcxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx</code>
        </p>
      </RichText>
    </div>
  ),
}
