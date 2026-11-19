// Every HTML recipe in the built @tanksterai/css, styled only by the compiled stylesheet (no React,
// no Tailwind), through axe in the five display modes. A product that copies a recipe gets markup
// that already passed here.
import axe from "axe-core"
import { afterEach, expect, test } from "vitest"
import { page } from "vitest/browser"

import "@tanksterai/css/fonts.css"
import "@tanksterai/css/tankster.css"

import budgets from "../../budgets.json"
import index from "../../packages/css/dist/recipes/recipes.json"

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
