import * as React from "react"

import { cn } from "../../lib/utils.ts"

/**
 * Free-flowing words that have structure: paragraphs, numbered and bulleted lists, bold and inline
 * code. For a fact whose value is more than one line (the policy statements an approval would grant).
 * The product parses its text into plain elements (`p`, `ol`, `ul`, `li`, `strong`, `code`) and puts
 * them inside, with no classes of their own: this component styles them by element, so the look stays
 * here (rules 13 and 15). It carries no colour of its own; the text takes the colour of what it sits
 * in (an ActionFact's tone). It is a block (`div`), so it goes where flow content is allowed, an
 * ActionFact's value. It does not go in a `ClaimQuote`: the quote's quotation marks are inline text
 * around its children, so a block would leave each mark alone on a line, and an `empty` quote sits in
 * a `p`. Text and inline elements keep their normal flow, and blocks sit a gap apart. List markers take the same colour as the text. Long words and IDs wrap instead of widening the page. Nothing here runs script or reads
 * markup: the product builds the elements from text, never from HTML.
 */
function RichText({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="rich-text"
      className={cn(
        "[overflow-wrap:anywhere] [&>*+*]:mt-2",
        "[&_p]:m-0",
        "[&_ol]:m-0 [&_ol]:list-decimal [&_ol]:ps-6 [&_ul]:m-0 [&_ul]:list-disc [&_ul]:ps-6",
        "[&_li]:ps-1 [&_li+li]:mt-1.5",
        "[&_strong]:font-semibold [&_code]:font-mono [&_code]:text-[0.9em]",
        className
      )}
      {...props}
    />
  )
}

export { RichText }
