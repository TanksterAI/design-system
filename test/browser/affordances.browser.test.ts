// Everything clickable shows the pointer, and a disabled control shows not-allowed, with only the
// compiled stylesheet: in every recipe, and on the bare HTML a product writes itself. Tailwind 4's
// preflight leaves buttons on the browser's default arrow, which made every Tankster button look
// inert (the front door's Allow and Deny, November 2026).
import { afterEach, expect, test } from "vitest"

import "@tanksterai/css/fonts.css"
import "@tanksterai/css/tankster.css"

import index from "../../packages/css/dist/recipes/recipes.json"

const files = import.meta.glob("../../packages/css/dist/recipes/*.html", { query: "?raw", import: "default", eager: true }) as Record<string, string>
const html = (file: string) => {
  const found = Object.entries(files).find(([p]) => p.endsWith(`/${file}`))
  if (!found) throw new Error(`${file} is missing from dist/recipes`)
  return found[1]
}
const recipes = index.recipes.filter((r) => !["head", "jsonld", "document"].includes(r.kind))

const CLICKABLE = [
  "button",
  '[role="button"]',
  '[role="switch"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="option"]',
  "summary",
  "select",
  "a[href]",
  'input:is([type="button"], [type="submit"], [type="reset"], [type="checkbox"], [type="radio"], [type="file"], [type="color"])',
].join(", ")

const describe = (el: Element) => `${el.tagName.toLowerCase()}${el.getAttribute("role") ? `[role=${el.getAttribute("role")}]` : ""} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40)}"`

/** One line per clickable control whose cursor does not say what it does. */
export function wrongCursors(root: Element): string[] {
  const problems: string[] = []
  for (const el of root.querySelectorAll(CLICKABLE)) {
    const style = getComputedStyle(el)
    if (el.matches(':disabled, [aria-disabled="true"]')) {
      // A disabled Button is pointer-events: none (as shadcn/ui's is), so the pointer never rests on it
      // and what shows is the cursor of whatever is underneath: nothing to check on the button itself.
      if (style.pointerEvents !== "none" && style.cursor !== "not-allowed") problems.push(`disabled ${describe(el)} has cursor: ${style.cursor}`)
      continue
    }
    if (style.cursor !== "pointer") problems.push(`${describe(el)} has cursor: ${style.cursor}`)
  }
  return problems
}

afterEach(() => {
  document.body.innerHTML = ""
  document.head.querySelectorAll("style[data-test]").forEach((s) => s.remove())
})

test("the recipes have clickable controls to check", () => {
  document.body.innerHTML = recipes.map((r) => html(r.file)).join("")
  expect(document.body.querySelectorAll(CLICKABLE).length).toBeGreaterThan(5)
})

test.each(recipes.map((r) => [r.id, r] as const))("%s: every clickable control shows the pointer", (_id, recipe) => {
  document.documentElement.lang = "en-GB"
  document.body.innerHTML = `<div class="glass rounded-2xl p-6">${html(recipe.file)}</div>`
  expect(wrongCursors(document.body), recipe.file).toEqual([])
})

test("bare HTML gets the same cursors, and no double-tap zoom on a control", () => {
  document.body.innerHTML = [
    '<button id="go">Go</button>',
    '<button id="off" disabled>Off</button>',
    '<div id="fake" role="button" tabindex="0">Fake</div>',
    '<details><summary id="more">More</summary></details>',
    '<select id="pick" aria-label="Pick"><option>A</option></select>',
    '<label id="remember"><input type="checkbox"> Remember</label>',
    '<label id="locked"><input type="checkbox" disabled> Locked</label>',
    '<input id="send" type="submit" value="Send">',
    '<input id="name" type="text" aria-label="Name">',
  ].join("")
  const cursor = (id: string) => getComputedStyle(document.getElementById(id)!).cursor
  expect(cursor("go")).toBe("pointer")
  expect(cursor("off")).toBe("not-allowed")
  expect(cursor("fake")).toBe("pointer")
  expect(cursor("more")).toBe("pointer")
  expect(cursor("pick")).toBe("pointer")
  expect(cursor("remember")).toBe("pointer")
  expect(cursor("locked")).toBe("not-allowed")
  expect(cursor("send")).toBe("pointer")
  // A text field keeps the browser's own cursor (the I-beam: `auto`, or `text` where the engine's own
  // sheet says so, as Chromium's now does), never the pointer.
  expect(["auto", "text"]).toContain(cursor("name"))
  expect(getComputedStyle(document.getElementById("go")!).touchAction).toBe("manipulation")
  expect(wrongCursors(document.body)).toEqual([])
})

test("every kind of control the base layer makes clickable shows not-allowed when disabled or aria-disabled", () => {
  const INPUTS = ["button", "submit", "reset", "checkbox", "radio", "file", "color", "text"]
  document.body.innerHTML = [
    '<button disabled>Off</button>',
    '<button aria-disabled="true">Off</button>',
    '<div role="button" aria-disabled="true" tabindex="0">Off</div>',
    '<div role="switch" aria-checked="false" aria-disabled="true" tabindex="0">Off</div>',
    '<div role="tablist"><div role="tab" aria-selected="false" aria-disabled="true" tabindex="0">Off</div></div>',
    '<div role="menu"><div role="menuitem" aria-disabled="true" tabindex="-1">Off</div></div>',
    '<div role="listbox" aria-label="Pick"><div role="option" aria-selected="false" aria-disabled="true">Off</div></div>',
    '<details><summary aria-disabled="true">Off</summary></details>',
    '<select disabled aria-label="Off"><option>A</option></select>',
    '<select aria-disabled="true" aria-label="Off"><option>A</option></select>',
    ...INPUTS.map((type) => `<input type="${type}" disabled aria-label="Off">`),
    ...INPUTS.map((type) => `<input type="${type}" aria-disabled="true" aria-label="Off">`),
    '<textarea disabled aria-label="Off"></textarea>',
  ].join("")
  // Not the <option> inside a disabled <select>, which Chromium also matches as :disabled.
  const controls = document.body.querySelectorAll(':is(:disabled, [aria-disabled="true"]):not(option)')
  expect(controls.length).toBe(27)
  for (const el of controls) expect(getComputedStyle(el).cursor, el.outerHTML).toBe("not-allowed")
  expect(wrongCursors(document.body)).toEqual([])
})

test("a file input's button follows its input: pointer when enabled, not-allowed when disabled", () => {
  document.body.innerHTML =
    '<input id="on" type="file" aria-label="On"><input id="off" type="file" disabled aria-label="Off"><input id="aria-off" type="file" aria-disabled="true" aria-label="Off">'
  const button = (id: string) => getComputedStyle(document.getElementById(id)!, "::file-selector-button").cursor
  expect(button("on")).toBe("pointer")
  expect(button("off")).toBe("not-allowed")
  expect(button("aria-off")).toBe("not-allowed")
})

test("a utility still beats the base layer", () => {
  // The compiled stylesheet's own cursor-pointer utility: it is there (a bare <span> gets it, and no base
  // rule gives a span a cursor), and it beats the base layer's not-allowed on a disabled button.
  document.body.innerHTML = '<span id="probe" class="cursor-pointer">Probe</span><button id="b" class="cursor-pointer" disabled>Wait</button>'
  expect(getComputedStyle(document.getElementById("probe")!).cursor).toBe("pointer")
  expect(getComputedStyle(document.getElementById("b")!).cursor).toBe("pointer")
  // Layer order, not specificity: a utility of this test's own, in the stylesheet's utilities layer,
  // with a single class (less specific than the base rule's selector), beats the base layer's pointer.
  const style = document.createElement("style")
  style.dataset.test = ""
  style.textContent = "@layer utilities{.test-cursor-grab{cursor:grab}}"
  document.head.append(style)
  document.body.innerHTML = '<button id="grab">Drag</button><button id="plain">Go</button>'
  document.getElementById("grab")!.className = "test-cursor-grab"
  expect(getComputedStyle(document.getElementById("grab")!).cursor).toBe("grab")
  expect(getComputedStyle(document.getElementById("plain")!).cursor).toBe("pointer")
})

test("the check catches a clickable control left on the arrow", () => {
  const style = document.createElement("style")
  style.dataset.test = ""
  style.textContent = "#arrow{cursor:default}"
  document.head.append(style)
  document.body.innerHTML = '<button id="arrow">Allow</button><button>Deny</button>'
  expect(wrongCursors(document.body)).toEqual(['button "Allow" has cursor: default'])
})
