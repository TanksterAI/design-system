import type * as React from "react"

/**
 * For stories only: a confirm dialog's action is a real POST submit, so a page that copies the recipe
 * and never runs JavaScript does the right thing. In Storybook (and its tests) there is no server to
 * post to, so this handler stops the navigation and closes the dialog with the submitter's value as
 * its returnValue, which the play functions check. Event handlers are not part of server markup, so
 * the recipe is unaffected.
 */
export function submitInStory(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault()
  const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
  event.currentTarget.closest("dialog")?.close(submitter?.value ?? "")
}
