import * as React from "react"

import { cn } from "../../lib/utils.ts"
import { Button } from "../ui/button.tsx"
import { Field, FieldDescription, FieldError, FieldLabel } from "../ui/field.tsx"
import { Input } from "../ui/input.tsx"
import { ClaimQuote } from "./claim-quote.tsx"

/**
 * The owner's questions to the agent while an approval waits, and the answers, under the action card. The
 * owner's question is quoted as theirs; the answer is quoted as the agent's claim (`ClaimQuote`), never as
 * a fact. Asking changes nothing about the request, so the panel says so next to the field.
 *
 * The field is a native form posting to `action`: it works without JavaScript. `remaining` is how many
 * questions are left for this request (0 hides the field and says why). `error` names what went wrong with
 * the last question, in words, and is wired to the field. Products add what they need to the form through
 * `children` (a hidden field, the passkey step their page runs); this component adds no script and no style.
 */
function AskPanel({
  className,
  heading,
  exchanges,
  remaining,
  action,
  method = "post",
  fieldName = "ask",
  fieldLabel = "Your question",
  maxQuestion = 300,
  answerLabel = "The agent says",
  answerSource,
  submitLabel = "Ask",
  error,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "style" | "children"> & {
  /** The heading of the panel, said in words: "Ask about this request". */
  heading: React.ReactNode
  /** The rounds so far, oldest first: the owner's question, and the agent's answer once it has given one (absent while open). */
  exchanges: { question: string; answer?: string }[]
  /** Questions left for this request. At 0 the field is not shown. */
  remaining: number
  /** Where the question is posted. */
  action: string
  method?: "post" | "get"
  /** The name of the question field in the form data. */
  fieldName?: string
  fieldLabel?: React.ReactNode
  /** The most characters a question may hold; the field and the words both say so. */
  maxQuestion?: number
  /** Whose claim an answer is: "The agent says". */
  answerLabel?: React.ReactNode
  /** Who gave the answers, named by the product: "Claude Code, session 3f2a". */
  answerSource?: React.ReactNode
  submitLabel?: React.ReactNode
  /** What went wrong with the last question, said in words. */
  error?: React.ReactNode
  /** Products add hidden fields or their own passkey step here, inside the form. */
  children?: React.ReactNode
}) {
  const id = React.useId()
  const fieldId = `${id}-question`
  const errorId = `${id}-error`
  const hintId = `${id}-hint`

  return (
    <section data-slot="ask-panel" className={cn("flex flex-col gap-4", className)} {...props}>
      <h2 className="m-0 text-base font-semibold">{heading}</h2>

      {exchanges.length > 0 ? (
        <ol data-slot="ask-exchanges" className="m-0 flex list-none flex-col gap-4 p-0">
          {exchanges.map((exchange, index) => (
            <li key={index} className="flex flex-col gap-3">
              <ClaimQuote label="You asked">{exchange.question}</ClaimQuote>
              {exchange.answer !== undefined ? (
                <ClaimQuote label={answerLabel} source={answerSource}>
                  {exchange.answer}
                </ClaimQuote>
              ) : (
                <p data-slot="ask-waiting" className="m-0 text-sm text-muted-foreground">
                  Waiting for an answer.
                </p>
              )}
            </li>
          ))}
        </ol>
      ) : null}

      {remaining > 0 ? (
        <form data-slot="ask-form" method={method} action={action} className="flex flex-col gap-3">
          <Field invalid={error ? true : undefined}>
            <FieldLabel htmlFor={fieldId}>{fieldLabel}</FieldLabel>
            <Input
              id={fieldId}
              name={fieldName}
              required
              maxLength={maxQuestion}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? `${hintId} ${errorId}` : hintId}
            />
            <FieldDescription id={hintId}>
              Up to {maxQuestion} characters. The answer is shown as the agent&apos;s claim. Asking changes nothing about
              this request. {remaining === 1 ? "One question left." : `${remaining} questions left.`}
            </FieldDescription>
            {error ? <FieldError id={errorId}>{error}</FieldError> : null}
          </Field>
          {children}
          <Button type="submit" variant="outline" className="self-start">
            {submitLabel}
          </Button>
        </form>
      ) : (
        <p data-slot="ask-limit" className="m-0 text-sm text-muted-foreground">
          No questions are left for this request.
        </p>
      )}
    </section>
  )
}

export { AskPanel }
