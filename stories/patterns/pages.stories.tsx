import type { Meta, StoryObj } from "@storybook/react-vite"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Mark } from "@/components/tankster/mark"

// Whole pages every public product needs. The recipe built from each story is the page body; wrap it
// in the "public page" head recipe and set lang="en-GB" on <html>.
const meta = {
  title: "Patterns/Pages",
  parameters: { surface: "none" },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/**
 * The accessibility statement, in the shape of the UK government's model statement. Replace the
 * bracketed placeholders; keep the headings, which people using assistive technology look for.
 */
export const AccessibilityStatement: Story = {
  render: () => (
    <main className="mx-auto w-full max-w-[680px]" aria-labelledby="a11y-title">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Mark className="size-6" />
            <span className="text-sm font-semibold">Tankster AI</span>
          </div>
          <CardTitle>
            <h1 id="a11y-title" className="m-0 text-2xl font-semibold tracking-tight">
              Accessibility statement for [product name]
            </h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 leading-relaxed">
          <p className="m-0">
            This statement applies to [product name] at [address]. Tankster AI Ltd wants as many people as possible to be able to use
            it. You should be able to change colours, contrast and fonts, zoom in to 400% without the text spilling off the screen,
            and get around it using a keyboard, speech recognition software or a screen reader.
          </p>
          <h2 className="m-0 text-lg font-semibold">How accessible this product is</h2>
          <p className="m-0">
            It aims to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA. [List any parts that do not, and why.]
          </p>
          <h2 className="m-0 text-lg font-semibold">Feedback and contact information</h2>
          <p className="m-0">
            If you need information in a different format, or you find a problem, email{" "}
            <a className="text-brand-text underline underline-offset-3 hover:text-foreground" href="mailto:accessibility@example.com">
              [contact address]
            </a>
            . We will reply within [number] working days.
          </p>
          <h2 className="m-0 text-lg font-semibold">Enforcement procedure</h2>
          <p className="m-0">
            If you are not happy with how we respond to your complaint, contact the Equality Advisory and Support Service (EASS).
          </p>
          <h2 className="m-0 text-lg font-semibold">How we tested it</h2>
          <p className="m-0">
            Every component is checked automatically with axe in dark and light themes, with more contrast and under forced colours,
            and its colours against WCAG contrast minimums. [Add any manual testing, with dates.]
          </p>
          <p className="m-0 text-sm text-muted-foreground">This statement was prepared on [date]. It was last reviewed on [date].</p>
        </CardContent>
      </Card>
    </main>
  ),
}
