// A form that is submitting (aria-busy="true", set by the page's own script on submit) shows it: its
// buttons show progress and fade, so a second press is visibly pointless. The script that sets it
// also ignores further submits (the front door's consent and approval pages).
import { afterEach, expect, test } from "vitest"

import "@tanksterai/css/fonts.css"
import "@tanksterai/css/tankster.css"

afterEach(() => {
  document.body.innerHTML = ""
})

test("a busy form's buttons show progress and fade; an idle form's do not", () => {
  document.body.innerHTML =
    '<form id="idle" method="post"><button id="a" type="submit">Allow</button></form>' +
    '<form id="busy" method="post" aria-busy="true"><button id="b" type="submit">Allow</button><input id="c" type="submit" value="Deny"></form>'
  const style = (id: string) => getComputedStyle(document.getElementById(id)!)
  expect(style("a").cursor).toBe("pointer")
  expect(style("a").opacity).toBe("1")
  for (const id of ["b", "c"]) {
    expect(style(id).cursor, id).toBe("progress")
    expect(style(id).opacity, id).toBe("0.7")
  }
})
