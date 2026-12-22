// Every HTML recipe in the built @tanksterai/css, styled only by the compiled stylesheet (no React,
// no Tailwind), through axe in the five display modes. A product that copies a recipe gets markup
// that already passed here.
import axe from "axe-core"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"

import "@tanksterai/css/fonts.css"
import "@tanksterai/css/tankster.css"

import compiledCss from "../../packages/css/dist/tankster.css?raw"
import budgets from "../../budgets.json"
import index from "../../packages/css/dist/recipes/recipes.json"
import { finishAnimations, layoutProblems } from "../../packages/css/dist/ui-checks.mjs"

const files = import.meta.glob("../../packages/css/dist/recipes/*.html", { query: "?raw", import: "default", eager: true }) as Record<string, string>
const html = (file: string) => {
  const found = Object.entries(files).find(([p]) => p.endsWith(`/${file}`))
  if (!found) throw new Error(`${file} is missing from dist/recipes`)
  return found[1]
}

const BACKDROP = html("document.html").match(/<div data-slot="ambient-backdrop"[\s\S]*?<\/div><\/div>/)![0]
const stories = index.recipes.filter((r) => !["head", "jsonld", "document"].includes(r.kind))

/** The text an aria-labelledby or <label> gives an element, or "". */
function nameOf(el: Element): string {
  const label = el.getAttribute("aria-label")?.trim()
  if (label) return label
  const byIds = (el.getAttribute("aria-labelledby") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
    .join(" ")
    .trim()
  if (byIds) return byIds
  const labels = (el as HTMLInputElement).labels
  return labels ? [...labels].map((l) => l.textContent?.trim() ?? "").join(" ").trim() : ""
}

/**
 * Rules axe does not check, on a mounted recipe. Returns one line per problem.
 *   - Every meter has a name: axe checks role="meter" but skips the native <meter>.
 *   - Every field error is announced with its control: some control in the field points at it with
 *     aria-describedby and says aria-invalid="true".
 *   - A dialog that offers a destructive action starts on a safe one (autofocus on a button that is
 *     not destructive), and its destructive button is a real submit, never just a close: copied
 *     without JavaScript, "Unpair" must do something "Keep it" does not.
 *   - A live region holds no button: it is re-read whenever anything in it changes, and with the
 *     default aria-atomic="true" of role="status" the whole region is read, controls included.
 */
export function unwritten(root: Element): string[] {
  const problems: string[] = []
  for (const meter of root.querySelectorAll('meter, [role="meter"]')) {
    if (!nameOf(meter)) problems.push(`a meter has no name: ${meter.outerHTML.slice(0, 120)}`)
  }
  for (const error of root.querySelectorAll('[data-slot="field-error"]')) {
    const field = error.closest('[data-slot="field"]') ?? root
    const control = [...field.querySelectorAll("[aria-describedby]")].find((c) => c.getAttribute("aria-describedby")!.split(/\s+/).includes(error.id))
    if (!error.id || !control) problems.push(`a field error is not referenced by its control's aria-describedby: ${error.textContent}`)
    else if (control.getAttribute("aria-invalid") !== "true") problems.push(`the control described by "${error.textContent}" is not aria-invalid="true"`)
  }
  for (const region of root.querySelectorAll('[role="status"], [role="alert"], [aria-live]:not([aria-live="off"])')) {
    if (region.querySelector('button, [role="button"], input[type="button"], input[type="submit"]')) {
      problems.push(`a live region contains a button; keep the actions outside it: ${region.outerHTML.slice(0, 100)}`)
    }
  }
  for (const dialog of root.querySelectorAll("dialog")) {
    const destructive = [...dialog.querySelectorAll('button[data-variant^="destructive"]')]
    if (!destructive.length) continue
    const focused = dialog.querySelector("[autofocus]")
    if (!focused) problems.push(`dialog #${dialog.id} offers a destructive action but autofocuses nothing`)
    else if (/^destructive/.test(focused.getAttribute("data-variant") ?? "")) problems.push(`dialog #${dialog.id} autofocuses its destructive action`)
    for (const button of destructive as HTMLButtonElement[]) {
      const method = (button.getAttribute("formmethod") ?? button.form?.getAttribute("method") ?? "get").toLowerCase()
      if (button.type !== "submit" || button.hasAttribute("command") || !button.form || method === "dialog") {
        problems.push(`dialog #${dialog.id}: "${button.textContent}" only closes the dialog; make it a submit in a form that posts`)
      }
    }
  }
  return problems
}

afterEach(() => {
  document.body.innerHTML = ""
})

test("every story has a recipe to check", () => {
  expect(stories.length).toBeGreaterThan(30)
})

test.each(stories.map((r) => [r.id, r] as const))("%s has no axe violations", async (_id, recipe) => {
  document.documentElement.lang = "en-GB"
  // The page shell from document.html: the glow, then the recipe on glass unless it brings its own surface.
  const content = recipe.surface === "glass" ? `<div class="glass rounded-2xl p-6">${html(recipe.file)}</div>` : html(recipe.file)
  document.body.innerHTML = `<div class="relative isolate flex min-h-dvh items-center justify-center p-10">${BACKDROP}<div>${content}</div></div>`
  const results = await axe.run(document.body, {
    resultTypes: ["violations"],
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
    // A recipe is a fragment of a page: the page around it supplies the landmarks and the h1.
    rules: { region: { enabled: false }, "landmark-one-main": { enabled: false }, "page-has-heading-one": { enabled: false } },
  })
  const report = results.violations.map((v) => `${v.id}: ${v.help}\n  ${v.nodes.map((n) => `${n.target.join(" ")} ${n.failureSummary ?? ""}`).join("\n  ")}`)
  expect(report, `${recipe.file}`).toEqual([])
  // What axe does not check: meter names, field-error wiring, safe confirm dialogs.
  expect(unwritten(document.body), recipe.file).toEqual([])
  // No style attribute anywhere a recipe renders.
  expect(document.body.querySelector("[style]")).toBeNull()
})

test("the checks axe does not make catch what they are meant to catch", () => {
  const html = (markup: string) => {
    const root = document.createElement("div")
    root.innerHTML = markup
    document.body.append(root)
    return root
  }
  expect(unwritten(html('<meter value="1"></meter>'))).toHaveLength(1)
  expect(unwritten(html('<meter value="1" aria-label="Time left"></meter>'))).toEqual([])
  expect(unwritten(html('<label for="m">Storage</label><meter id="m" value="1"></meter>'))).toEqual([])
  expect(unwritten(html('<div data-slot="field"><input aria-invalid="true"><div data-slot="field-error" id="e">Bad</div></div>'))).toHaveLength(1)
  expect(unwritten(html('<div data-slot="field"><input aria-describedby="e2"><div data-slot="field-error" id="e2">Bad</div></div>'))).toHaveLength(1)
  expect(unwritten(html('<div data-slot="field"><input aria-invalid="true" aria-describedby="e3"><div data-slot="field-error" id="e3">Bad</div></div>'))).toEqual([])
  expect(unwritten(html('<div role="status"><span>Online</span><button type="button">Sync</button></div>'))).toHaveLength(1)
  expect(unwritten(html('<div role="status"><span>Online</span></div><button type="button">Sync</button>'))).toEqual([])
  const close = '<button type="button" command="close" commandfor="d" autofocus>Keep</button>'
  expect(unwritten(html(`<dialog id="d">${close}<button type="button" command="close" data-variant="destructive-solid">Unpair</button></dialog>`))).toHaveLength(1)
  expect(unwritten(html(`<dialog id="d"><form method="post">${close.replace(" autofocus", "")}<button type="submit" data-variant="destructive-solid" autofocus>Unpair</button></form></dialog>`))).toHaveLength(1)
  expect(unwritten(html(`<dialog id="d"><form method="dialog">${close}<button type="submit" data-variant="destructive-solid">Unpair</button></form></dialog>`))).toHaveLength(1)
  expect(unwritten(html(`<dialog id="d"><form method="post">${close}<button type="submit" data-variant="destructive-solid">Unpair</button></form></dialog>`))).toEqual([])
})

// Every approval screen on a 360 px phone, inside the page shell's 16 px padding (document.html):
// nothing wider than its box (screen-reader-only text clips by design) and no control outside the
// panel. The visual baselines are 1024 px wide, so only this would see a phone-width overflow. The
// request details are opened first, so the exact request is measured too (it must wrap, never scroll
// sideways); a closed dialog (Ask) has no box, so its controls are not measured.
const PHONE_SCREENS = [
  "patterns-approval--waiting",
  "patterns-approval--card",
  "patterns-approval--card-with-mismatch",
  "patterns-approval--ask-thread",
  "patterns-approval--unknown-operation",
  "patterns-approval--history-row",
  "patterns-approval--in-progress",
  "patterns-approval--done",
  "patterns-approval--failed",
]
test.each(PHONE_SCREENS)("%s fits a 360 px phone", async (id) => {
  const recipe = index.recipes.find((r) => r.id === id)
  expect(recipe, id).toBeDefined()
  // A real phone viewport: the pattern's layout switches at the sm breakpoint, which reads the viewport.
  await page.viewport(360, 780)
  try {
    document.documentElement.lang = "en-GB"
    document.body.innerHTML = `<div class="w-[360px] p-4">${html(recipe!.file)}</div>`
    await document.fonts.ready
    const shell = document.body.firstElementChild!
    for (const details of shell.querySelectorAll("details")) details.open = true
    const panel = shell.querySelector('[data-slot="card"]')!.getBoundingClientRect()
    const overflowing = [...shell.querySelectorAll("*")]
      .filter((e) => !e.classList.contains("sr-only") && getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 1)
      .map((e) => e.getAttribute("data-slot") ?? e.tagName.toLowerCase())
    expect(overflowing, `wider than their box: ${overflowing.join(", ")}`).toEqual([])
    // Each button keeps its size's full height (lg 44 px, sm 32 px): a flex rule must not squash it.
    const HEIGHT: Record<string, number> = { lg: 44, sm: 32 }
    for (const control of shell.querySelectorAll("button")) {
      if (control.closest("dialog:not([open])")) continue
      const box = control.getBoundingClientRect()
      expect(box.right, control.textContent ?? "").toBeLessThanOrEqual(panel.right + 0.5)
      expect(box.left, control.textContent ?? "").toBeGreaterThanOrEqual(panel.left - 0.5)
      const size = control.getAttribute("data-size") ?? ""
      if (size in HEIGHT) expect(box.height, `${control.textContent} (${size})`).toBeGreaterThanOrEqual(HEIGHT[size] - 0.5)
    }
    // A dialog (Ask), opened: on the phone's screen, with every control inside it.
    for (const dialog of shell.querySelectorAll("dialog")) {
      dialog.showModal()
      try {
        const box = dialog.getBoundingClientRect()
        expect(box.left, `#${dialog.id}`).toBeGreaterThanOrEqual(0)
        expect(box.right, `#${dialog.id}`).toBeLessThanOrEqual(360.5)
        expect(dialog.scrollWidth, `#${dialog.id} scrolls sideways`).toBeLessThanOrEqual(dialog.clientWidth + 1)
        for (const control of dialog.querySelectorAll("button, input")) {
          const c = control.getBoundingClientRect()
          expect(c.left, control.textContent ?? "").toBeGreaterThanOrEqual(box.left - 0.5)
          expect(c.right, control.textContent ?? "").toBeLessThanOrEqual(box.right + 0.5)
        }
      } finally {
        dialog.close()
      }
    }
  } finally {
    await page.viewport(1024, 768)
  }
})

// The extension popup is 360 px wide and Chrome caps it at 600 px tall (budgets.json). The recipe,
// styled only by the compiled stylesheet and the fonts, must fit.
const { popup } = budgets.limits
test.each(popup.recipes)("%s fits the extension popup", async (id) => {
  const recipe = index.recipes.find((r) => r.id === id)
  expect(recipe, id).toBeDefined()
  document.documentElement.lang = "en-GB"
  document.body.innerHTML = `<div class="w-fit">${html(recipe!.file)}</div>`
  await document.fonts.ready
  const box = document.body.firstElementChild!.firstElementChild!.getBoundingClientRect()
  expect(box.width).toBeLessThanOrEqual(popup.widthPx)
  expect(box.height).toBeGreaterThan(100)
  expect(box.height).toBeLessThanOrEqual(popup.maxHeightPx)
})

// The layout invariants are the ones every product runs: @tanksterai/css/ui-checks ships this exact
// function, so a recipe that passes here passes in a product, and a fix to the rule reaches both.
// Every call measures the whole page (document.body); dialogs are measured one at a time, open.
const crowding = (_root: Element, minGap: number) => layoutProblems({ minGap, spill: false, dialogs: false })
const dialogsCrowding = (_root: Element, minGap: number) => layoutProblems({ minGap, spill: false }).filter((p) => p.startsWith("in dialog #") || p.startsWith("a disclosure's opening could not"))

const SPACE_2 = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--space-2"))

// Measured in a viewport tall enough that nothing scrolls, so a sticky action bar sits where it rests
// rather than pinned over the content it floats above while the page scrolls.
test.each(stories.map((r) => [r.id, r] as const))("%s keeps its controls apart", async (_id, recipe) => {
  await page.viewport(1024, 4000)
  try {
    document.documentElement.lang = "en-GB"
    const content = recipe.surface === "glass" ? `<div class="glass rounded-2xl p-6">${html(recipe.file)}</div>` : html(recipe.file)
    document.body.innerHTML = `<div class="p-10">${content}</div>`
    await document.fonts.ready
    // A tripwire: the gap is the --space-2 token, and it is 8 px.
    expect(SPACE_2()).toBe(8)
    for (const details of document.body.querySelectorAll("details")) details.open = true
    expect(crowding(document.body, SPACE_2()), recipe.file).toEqual([])
    expect(dialogsCrowding(document.body, SPACE_2()), recipe.file).toEqual([])
  } finally {
    await page.viewport(1024, 768)
  }
})

// Whole screens and pages must reflow to 320 CSS px (WCAG 1.4.10) inside the page shell's 16 px
// padding: no sideways scroll, nothing outside the screen, and the controls still apart.
// The extension popup is 360 px wide by definition: Chrome sizes a popup to its content, so a fluid
// width would have nothing to fill. Its own gate (budgets.json) measures it there, and the test above
// still measures its controls.
const SCREENS = stories.filter((r) => (r.kind === "pattern" || r.kind === "page") && !popup.recipes.includes(r.id))
test.each(SCREENS.map((r) => [r.id, r] as const))("%s reflows to 320 px", async (_id, recipe) => {
  await page.viewport(320, 4000)
  try {
    document.documentElement.lang = "en-GB"
    document.body.innerHTML = `<div class="p-4">${html(recipe.file)}</div>`
    await document.fonts.ready
    for (const details of document.body.querySelectorAll("details")) details.open = true
    expect(document.documentElement.scrollWidth, `${recipe.file} scrolls sideways`).toBeLessThanOrEqual(document.documentElement.clientWidth + 1)
    // The whole product check: spacing, targets, the viewport, nothing past either edge, and dialogs.
    expect(layoutProblems({ minGap: SPACE_2() }), recipe.file).toEqual([])
  } finally {
    await page.viewport(1024, 768)
  }
})

test.each(["line-chart", "bar-chart"])("patterns-chart--%s: the values are one press away, as a table", async (name) => {
  document.body.innerHTML = html(`patterns-chart--${name}.html`)
  const table = document.body.querySelector("table")!
  const summary = document.body.querySelector("summary")!
  expect(table.checkVisibility()).toBe(false)
  summary.click()
  await expect.poll(() => table.checkVisibility()).toBe(true)
  summary.click()
  await expect.poll(() => table.checkVisibility()).toBe(false)
})

// Density modes (data-density): the same screen in each mode must keep the layout invariants at the
// three widths products are checked at, and never put a control under the 24 px target floor.
const DENSITY_RECIPES = stories.filter((r) => r.id.startsWith("patterns-density--") && !r.id.endsWith("no-attribute"))
test.each(DENSITY_RECIPES.flatMap((r) => [320, 412, 1280].map((w) => [r.id, w, r] as const)))("%s keeps the layout at %i px", async (_id, width, recipe) => {
  await page.viewport(width, 4000)
  try {
    document.documentElement.lang = "en-GB"
    document.body.innerHTML = `<div class="p-4">${html(recipe.file)}</div>`
    await document.fonts.ready
    expect(document.documentElement.scrollWidth, `${recipe.file} scrolls sideways`).toBeLessThanOrEqual(document.documentElement.clientWidth + 1)
    expect(layoutProblems({ minGap: SPACE_2() }), recipe.file).toEqual([])
    for (const control of document.body.querySelectorAll('[data-slot="button"], [data-slot="input"]')) {
      expect(control.getBoundingClientRect().height, `${recipe.file}: ${control.getAttribute("data-slot")}`).toBeGreaterThanOrEqual(24)
    }
  } finally {
    await page.viewport(1024, 768)
  }
})

test("density rules: no inline styles, compact only for a fine pointer, an unknown value is ignored", () => {
  const css = compiledCss
  // Compact exists only behind (pointer: coarse) negated; test/density.test.ts measures a touch screen.
  expect(css).toMatch(/@media not all and \(pointer:\s*coarse\)\{@scope\s*\(\[data-density=compact\]\)/)
  // Outside a compact or comfortable region nothing is overridden: not a product's class, nor its own unlayered rule.
  const controls = `<button data-slot="button" data-size="default" class="h-11 px-5">Go</button><button data-slot="button" data-size="icon" class="size-10 own">x</button><input data-slot="input" class="own py-1.5" aria-label="x"><div data-slot="field" class="flex gap-2 own"></div><div data-slot="setting-row" class="min-h-11 own"></div><table><tr><th data-slot="table-head" class="h-10 own"></th><td data-slot="table-cell" class="py-2.5 own"></td></tr></table>`
  const sizes = (wrap: (html: string) => string) => {
    document.body.innerHTML = `<style>.own { height: 51px; min-height: 13px; padding-block: 3px; gap: 5px }</style>${wrap(controls)}`
    return [...document.body.querySelectorAll("[data-slot]")].map((el) => {
      const s = getComputedStyle(el)
      return [s.height, s.minHeight, s.paddingTop, s.paddingLeft, s.gap].join()
    })
  }
  const plain = sizes((html) => html)
  expect(plain[0]).toMatch(/^44px/)
  expect(plain[1]).toMatch(/^51px/)
  for (const value of ["default", "bogus"]) expect(sizes((html) => `<div data-density="${value}">${html}</div>`), value).toEqual(plain)
  expect(sizes((html) => `<div data-density="compact"><div data-density="default">${html}</div></div>`)).toEqual(plain)
  // The nearest region decides, however they nest; an unknown value is ignored, so it does not end one.
  const compact = sizes((html) => `<div data-density="compact">${html}</div>`)
  expect(compact[0]).toMatch(/^32px/)
  expect(sizes((html) => `<div data-density="compact"><div data-density="bogus">${html}</div></div>`)).toEqual(compact)
  expect(sizes((html) => `<div data-density="comfortable"><div data-density="default"><div data-density="compact">${html}</div></div></div>`)).toEqual(compact)
  expect(sizes((html) => `<div data-density="comfortable"><div data-density="compact">${html}</div></div>`)).toEqual(compact)
  const comfortable = sizes((html) => `<div data-density="comfortable">${html}</div>`)
  expect(comfortable[1]).toBe(plain[1].replace(/^51px/, "44px")) // over the layered size, and over .own by specificity
  expect(sizes((html) => `<div data-density="compact"><div data-density="comfortable">${html}</div></div>`)).toEqual(comfortable)
  // What carries the attribute is not itself resized.
  document.body.innerHTML = `<button data-density="compact" data-slot="button" data-size="default" class="h-10 px-4">Go</button>`
  expect(document.body.querySelector("button")!.getBoundingClientRect().height).toBe(40)
  document.body.innerHTML = `<div data-density="bogus"><button data-slot="button" data-size="default" class="h-10 px-4">Go</button></div>`
  expect(document.body.querySelector("button")!.getBoundingClientRect().height).toBe(40)
  expect(document.body.querySelector("[style]")).toBeNull()
})

test("the layout invariants catch what they are meant to catch", () => {
  const mount = (markup: string) => {
    document.body.innerHTML = `<div class="p-10">${markup}</div>`
    return document.body
  }
  const btn = (t: string) => `<button data-slot="button" class="inline-flex h-10 items-center px-4">${t}</button>`
  // Night Ledger's bug: two buttons loose in a paragraph, wrapped onto two lines in a narrow column.
  expect(crowding(mount(`<p class="w-[300px]">${btn("Use the free calculators")} ${btn("Read the rules")}</p>`), 8).some((p) => /apart/.test(p))).toBe(true)
  // Playwright sends the function by its source text: rebuilt from it, it must give the same answer.
  const rebuilt = new Function(`return (${layoutProblems.toString()})`)() as typeof layoutProblems
  expect(rebuilt({ minGap: 8 })).toEqual(layoutProblems({ minGap: 8 }))
  expect(rebuilt({ minGap: 8 }).length).toBeGreaterThan(0)
  expect(crowding(mount(`<div data-slot="actions" class="flex w-[300px] flex-wrap gap-3">${btn("Use the free calculators")}${btn("Read the rules")}</div>`), 8)).toEqual([])
  expect(crowding(mount(`<button class="size-4"></button>`), 8)[0]).toMatch(/under the 24 px target/)
  // A native checkbox is 13 px; inside a <label> the whole label is what a press reaches.
  expect(crowding(mount(`<input type="checkbox" aria-label="Bare">`), 8).some((p) => /under the 24 px target/.test(p))).toBe(true)
  expect(crowding(mount(`<label class="flex min-h-6 items-center gap-2"><input type="checkbox"> Wrapped</label>`), 8)).toEqual([])
  expect(crowding(mount(`<label class="text-xs leading-none"><input type="checkbox" class="size-2.5"> Too short</label>`), 8).some((p) => /under the 24 px target/.test(p))).toBe(true)
  // An inline label wrapped onto two short lines is not one 24 px target, however tall its box.
  expect(crowding(mount(`<div class="w-[300px] text-xs leading-none"><label><input type="checkbox" class="size-2.5"> I am liable for council tax on the home and planning permission has been granted</label></div>`), 8).some((p) => /under the 24 px target/.test(p))).toBe(true)
  // The label is the target, so it is what keeps its distance: two label rows touching fail.
  expect(crowding(mount(`<label class="flex min-h-6 items-center gap-2"><input type="checkbox"> One</label><label class="flex min-h-6 items-center gap-2"><input type="checkbox"> Two</label>`), 8).some((p) => /apart/.test(p))).toBe(true)
  // Links in a row are targets; a link in a sentence is WCAG 2.5.8's inline exception.
  expect(crowding(mount(`<nav class="flex"><a href="#a" class="text-sm">One</a><a href="#b" class="text-sm">Two</a></nav>`), 8).some((p) => /apart/.test(p))).toBe(true)
  expect(crowding(mount(`<p>Read <a href="#a">the rules</a> and <a href="#b">the guide</a>.</p>`), 8)).toEqual([])
  expect(crowding(mount(`<dialog>${btn("A")}${btn("B")}</dialog>`), 8)).toEqual([])
  // Overlap, and a control off the screen. (Only classes the compiled stylesheet has work here.)
  expect(crowding(mount(`<div class="relative w-fit">${btn("A")}<button data-slot="button" class="absolute inset-0">B</button></div>`), 8).some((p) => /0\.0 px apart/.test(p))).toBe(true)
  expect(crowding(mount(`<button data-slot="button" class="absolute -left-1/4 h-10 w-1/2">Off</button>`), 8).some((p) => /outside the viewport/.test(p))).toBe(true)
  // A switch is measured where it is pressed: its transparent input. Touching a button, it fails.
  expect(crowding(mount(`<div class="flex"><span data-slot="switch" class="relative inline-flex size-10"><input type="checkbox" role="switch" aria-label="Relay" class="absolute inset-0 opacity-0"></span>${btn("Save")}</div>`), 8).some((p) => /switch|input/.test(p) && /apart/.test(p))).toBe(true)
  // A control in a region that scrolls sideways is reachable, so it is not "outside the viewport".
  mount(`<div class="overflow-auto" role="region" aria-label="Wide" tabindex="0"><div class="flex"><div class="w-[640px] shrink-0"></div><div class="w-[640px] shrink-0"><button data-slot="button" class="h-10 w-full">Delete</button></div></div></div>`)
  expect(layoutProblems({ minGap: 8 })).toEqual([])
  // An app shell that scrolls (overflow: auto, not focusable) is no exemption: off-screen is still off-screen.
  mount(`<div class="overflow-auto"><div class="flex"><div class="w-[640px] shrink-0"></div><div class="w-[640px] shrink-0"><button data-slot="button" class="h-10 w-full">Delete</button></div></div></div>`)
  expect(layoutProblems({ minGap: 8 }).some((p) => /outside the viewport/.test(p))).toBe(true)
  expect(layoutProblems({ minGap: 8 }).some((p) => /runs past the edge/.test(p))).toBe(true)
  // Text cut off by a clipping card is lost content; a clipped glow with no text is decoration.
  mount(`<div class="overflow-hidden rounded-2xl"><div class="flex"><p class="w-[640px] shrink-0">One</p><p class="w-[640px] shrink-0">Two</p></div></div>`)
  expect(layoutProblems({ minGap: 8 }).some((p) => /^p runs past the edge/.test(p))).toBe(true)
  mount(`<div class="relative overflow-hidden"><div class="absolute -left-1/4 h-10 w-1/2"></div>Card</div>`)
  expect(layoutProblems({ minGap: 8 })).toEqual([])
  // Decoration (aria-hidden, as the ambient backdrop is) and fixed elements are not spill.
  mount(`<div aria-hidden="true" class="absolute -left-1/4 h-10 w-1/2"></div><div class="fixed -left-1/4 h-10 w-1/2"><span class="block">Drawer</span></div>`)
  expect(layoutProblems({ minGap: 8 })).toEqual([])
  mount(`<div class="absolute -left-1/4 h-10 w-1/2">Off the page</div>`)
  expect(layoutProblems({ minGap: 8 }).some((p) => /runs past the edge/.test(p))).toBe(true)
  // Every member of an exclusive accordion is measured, and the group keeps its name.
  mount(`<details name="g"><summary>One</summary>${btn("A")}${btn("B")}</details><details name="g"><summary>Two</summary></details>`)
  expect(layoutProblems({ minGap: 8, spill: false }).some((p) => /"A" and button "B"/.test(p))).toBe(true)
  expect([...document.querySelectorAll("details")].map((d) => d.getAttribute("name"))).toEqual(["g", "g"])
  // A dialog already open is measured as it is; a closed one named as the root is opened.
  document.body.innerHTML = `<dialog open id="o">${btn("Keep")}${btn("Unpair")}</dialog>`
  expect(layoutProblems({ minGap: 8, spill: false }).some((p) => p.startsWith("in dialog #o:"))).toBe(true)
  expect((document.getElementById("o") as HTMLDialogElement).open).toBe(true)
  document.body.innerHTML = `<dialog id="c">${btn("Keep")}${btn("Unpair")}</dialog>`
  expect(layoutProblems({ minGap: 8, root: "#c" }).some((p) => p.startsWith("in dialog #c:"))).toBe(true)
  expect((document.getElementById("c") as HTMLDialogElement).open).toBe(false)
  // An open dialog's own controls are measured.
  document.body.innerHTML = `<dialog id="d">${btn("Keep")}${btn("Unpair")}</dialog>`
  expect(dialogsCrowding(document.body, 8).some((p) => p.startsWith("in dialog #d:"))).toBe(true)
  document.body.innerHTML = `<dialog id="d"><div data-slot="actions" class="flex gap-3">${btn("Keep")}${btn("Unpair")}</div></dialog>`
  expect(dialogsCrowding(document.body, 8)).toEqual([])
})

test("finishAnimations ends a dialog's fade-in at once and leaves a spinner spinning", () => {
  document.body.innerHTML = `<span class="inline-block size-4 animate-spin" aria-hidden="true"></span>${html("components-dialog--confirm.html").replaceAll("{{dialog-id}}", "fade")}`
  const dialog = document.getElementById("fade") as HTMLDialogElement
  dialog.showModal()
  try {
    // Rebuilt from its source text, as Playwright sends it.
    const rebuilt = new Function(`return (${finishAnimations.toString()})`)() as typeof finishAnimations
    // Under reduced motion the stylesheet makes every animation 0.01 ms and one iteration, so there
    // may be nothing left to finish, and the spinner stops by itself.
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches
    const count = rebuilt("dialog:modal")
    if (motion) expect(count).toBeGreaterThan(0)
    expect(dialog.getAnimations({ subtree: true }).every((a) => a.playState === "finished")).toBe(true)
    expect(getComputedStyle(dialog).opacity).toBe("1")
    finishAnimations()
    const spinner = document.querySelector(".animate-spin")!
    if (motion) expect(spinner.getAnimations().map((a) => a.playState)).toEqual(["running"])
    expect(finishAnimations("#nothing-here")).toBe(0)
  } finally {
    dialog.close()
  }
})

// SiteNav's sheet menu on a phone (the stories run at 1024 px, where Menu is gone). Opened by its
// invoker command, it is a modal dialog: focus starts on Close, the page behind it cannot be reached
// by pointer or keyboard, and Close and Escape both put focus back on Menu.
test("the sheet menu holds focus on a phone and gives it back to Menu", async () => {
  await page.viewport(400, 800)
  try {
    document.documentElement.lang = "en-GB"
    document.body.innerHTML = `${html("tankster-site--floating-with-sheet.html").replaceAll("{{dialog-id}}", "site-menu")}<main><a id="behind" href="#behind">A link behind the sheet</a></main>`
    await document.fonts.ready
    const menu = document.querySelector<HTMLButtonElement>('[data-slot="site-menu-button"]')!
    const sheet = document.querySelector<HTMLDialogElement>('dialog[data-slot="site-menu"]')!
    expect(getComputedStyle(menu).display).not.toBe("none")
    // The button sits inside the floating header, even at a phone's width.
    const header = document.querySelector('[data-slot="site-header"]')!.getBoundingClientRect()
    expect(menu.getBoundingClientRect().right).toBeLessThanOrEqual(header.right - 0.5)
    await page.elementLocator(menu).click()
    await expect.poll(() => sheet.open).toBe(true)
    await expect.poll(() => (document.activeElement as HTMLElement | null)?.dataset.slot).toBe("site-menu-close")
    // Inert behind: the point where the link behind sits now hits the sheet, and Tab never reaches it.
    const behind = document.getElementById("behind")!.getBoundingClientRect()
    expect(sheet.contains(document.elementFromPoint(behind.left + 2, behind.top + 2))).toBe(true)
    for (let i = 0; i < 8; i++) {
      await userEvent.keyboard("{Tab}")
      expect(document.activeElement?.id).not.toBe("behind")
    }
    expect(sheet.querySelector('[aria-current="page"]')?.textContent).toMatch(/^Products/)
    await page.elementLocator(sheet.querySelector('[data-slot="site-menu-close"]')!).click()
    await expect.poll(() => sheet.open).toBe(false)
    await expect.poll(() => document.activeElement).toBe(menu)
    await page.elementLocator(menu).click()
    await expect.poll(() => sheet.open).toBe(true)
    await userEvent.keyboard("{Escape}")
    await expect.poll(() => sheet.open).toBe(false)
    await expect.poll(() => document.activeElement).toBe(menu)
    // The checks measure the sheet open, and find nothing wrong in it.
    expect(layoutProblems({ root: 'dialog[data-slot="site-menu"]' })).toEqual([])
  } finally {
    await page.viewport(1024, 768)
  }
})

// A Collapsible grows open, and its panel's opening is no animation getAnimations() can finish. The
// layout checks switch it off while they measure, so a panel just opened on a rendered page is measured
// at its full height: here the two buttons inside it touch, and the checks must see that.
test("layoutProblems measures a just-opened Collapsible at its full height", async () => {
  document.body.innerHTML = `<details data-slot="collapsible"><summary data-slot="collapsible-trigger">One</summary><div style="padding-top:16px"><button type="button">Inside</button><button type="button">Touching</button></div></details>`
  // Rendered closed first, as a product's page is: only then does opening it transition.
  await new Promise((r) => requestAnimationFrame(() => r(null)))
  await new Promise((r) => requestAnimationFrame(() => r(null)))
  const found = layoutProblems({})
  expect(found.some((p) => p.includes('"Inside"') && p.includes('"Touching"')), found.join("; ")).toBe(true)
  // Nothing is left behind: the panel animates again once the checks are done.
  expect(document.adoptedStyleSheets).toHaveLength(0)
})

// The same holds under a nonce-only CSP: the checks pause the opening with CSSOM, which style-src does
// not govern, not with a <style> element, which it does.
test("layoutProblems adds no <style> element to the page", () => {
  document.body.innerHTML = `<details data-slot="collapsible"><summary data-slot="collapsible-trigger">One</summary><p>Two</p></details>`
  const before = document.querySelectorAll("style").length
  const added: Node[] = []
  const watch = new MutationObserver((records) => records.forEach((r) => added.push(...r.addedNodes)))
  watch.observe(document.head, { childList: true })
  layoutProblems({})
  watch.disconnect()
  expect(added.filter((n) => n.nodeName === "STYLE")).toEqual([])
  expect(document.querySelectorAll("style").length).toBe(before)
})

// The sheet repeats the row's links; the current one must give up its pill's transition name there,
// over the current link's own, more specific rule.
test("the default sheet strips the pill's transition name from its copy of the links", () => {
  document.body.innerHTML = `<a data-current="true" class="data-[current=true]:[view-transition-name:nav-pill]" href="#a">Row</a><ul class="[&_*]:[view-transition-name:none]!"><li><a data-current="true" class="data-[current=true]:[view-transition-name:nav-pill]" href="#b">Sheet</a></li></ul>`
  const [row, sheet] = [...document.querySelectorAll("a")]
  expect(getComputedStyle(row).viewTransitionName).toBe("nav-pill")
  expect(getComputedStyle(sheet).viewTransitionName).toBe("none")
})
