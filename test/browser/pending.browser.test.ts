// A form that is submitting (aria-busy="true", set by the page's own script on submit) shows it: its
// buttons show progress, never not-allowed, and the ones the script has made inactive
// (aria-disabled="true") fade. Only an inactive control fades, so the fade never breaks the contrast
// minimum (WCAG 1.4.3 exempts inactive controls). The script also ignores further submits, and clears
// both attributes when the page comes back from the back-forward cache or the request fails (the
// front door's consent and approval pages; the agent guide says how).
import { afterEach, expect, test } from "vitest"

import "@tanksterai/css/fonts.css"
import "@tanksterai/css/tankster.css"

afterEach(() => {
  document.body.innerHTML = ""
})

const style = (id: string) => getComputedStyle(document.getElementById(id)!)

test("a busy form's inactive buttons show progress and fade; an idle form's do not", () => {
  document.body.innerHTML =
    '<form id="idle" method="post"><button id="a" type="submit">Allow</button></form>' +
    '<form id="busy" method="post" aria-busy="true">' +
    '<button id="b" type="submit" name="decision" value="approve" aria-disabled="true">Allow</button>' +
    '<input id="c" type="submit" name="decision" value="deny" aria-disabled="true">' +
    "</form>"
  expect(style("a").cursor).toBe("pointer")
  expect(style("a").opacity).toBe("1")
  for (const id of ["b", "c"]) {
    // The busy rule outranks the not-allowed one an aria-disabled button gets everywhere else.
    expect(style(id).cursor, id).toBe("progress")
    expect(style(id).opacity, id).toBe("0.7")
  }
})

test("outside a busy form an aria-disabled button says not-allowed, and keeps its contrast", () => {
  document.body.innerHTML = '<form method="post"><button id="b" type="submit" aria-disabled="true">Allow</button></form>'
  expect(style("b").cursor).toBe("not-allowed")
  expect(style("b").opacity).toBe("1")
})

test("a button the script has not made inactive shows progress but keeps its full contrast", () => {
  document.body.innerHTML = '<form method="post" aria-busy="true"><button id="b" type="submit">Allow</button><button id="d" type="submit" disabled>Deny</button></form>'
  expect(style("b").cursor).toBe("progress")
  expect(style("b").opacity).toBe("1")
  expect(style("d").cursor).toBe("progress")
  expect(style("d").opacity).toBe("0.7")
})

test("the script the agent guide describes: one submit, the submitter's value still sent, undone on pageshow", () => {
  document.body.innerHTML =
    '<form id="f" method="post" action="/consent"><button id="allow" type="submit" name="decision" value="approve">Allow</button>' +
    '<button id="deny" type="submit" name="decision" value="deny">Deny</button></form><p id="status" role="status"></p>'
  const form = document.getElementById("f") as HTMLFormElement
  const sent: string[] = []
  const submits = () => form.querySelectorAll<HTMLButtonElement>('button[type="submit"], input[type="submit"]')
  const settle = () => {
    form.removeAttribute("aria-busy")
    for (const b of submits()) b.removeAttribute("aria-disabled")
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault() // no server here; a real page lets the first submit through
    if (form.getAttribute("aria-busy") === "true") return
    form.setAttribute("aria-busy", "true")
    for (const b of submits()) b.setAttribute("aria-disabled", "true")
    document.getElementById("status")!.textContent = "Sending…"
    sent.push(new FormData(form, event.submitter).get("decision") as string)
  })
  window.addEventListener("pageshow", (event) => event.persisted && settle(), { once: true })

  document.getElementById("allow")!.click()
  document.getElementById("deny")!.click()
  expect(sent).toEqual(["approve"])
  expect(style("allow").cursor).toBe("progress")
  expect(style("deny").opacity).toBe("0.7")
  // aria-disabled, not disabled: the button is still in the form data, and assistive technology hears
  // it is unavailable.
  expect((document.getElementById("allow") as HTMLButtonElement).disabled).toBe(false)
  expect(document.getElementById("allow")!.getAttribute("aria-disabled")).toBe("true")

  window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))
  expect(form.hasAttribute("aria-busy")).toBe(false)
  expect(style("allow").cursor).toBe("pointer")
  expect(style("allow").opacity).toBe("1")
})
