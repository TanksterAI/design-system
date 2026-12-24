// @tanksterai/css/ui-checks: the layout and accessibility checks every product runs on its own pages,
// the same ones the design system's recipe gate runs on every recipe. Geometry, not pixels: a
// screenshot baseline records a mistake that was there on the first day as correct, and axe's
// target-size rule passes two 44 px buttons that touch. These measure the page.
//
// No dependencies. `layoutProblems` runs in the page (pass it to Playwright's page.evaluate, or call
// it in a browser test); the helpers below take a Playwright `page`. `checkAccessibility` needs
// `@axe-core/playwright` installed in the product.
//
// The Playwright types below are structural, so this file needs no dependency, not even for types.
/** @typedef {{ keyboard?: { press: (key: string) => Promise<void> }, evaluate: (fn: any, arg?: any) => Promise<any>, goto: (url: string) => Promise<unknown>, viewportSize: () => { width: number, height: number } | null, mouse?: { move: (x: number, y: number) => Promise<void>, down: () => Promise<void>, up: () => Promise<void> }, setViewportSize: (size: { width: number, height: number }) => Promise<void> }} UiPage */
/** A page with a mouse: only checkInteractionStates needs one. @typedef {UiPage & { keyboard: { press: (key: string) => Promise<void> }, mouse: { move: (x: number, y: number) => Promise<void>, down: () => Promise<void>, up: () => Promise<void> } }} UiMousePage */
/** A page with a keyboard: only checkFocusIndicators needs one. @typedef {UiPage & { keyboard: { press: (key: string) => Promise<void> } }} UiKeyboardPage */
/** @typedef {{ (name: string, body: (fixtures: { page: UiPage }) => Promise<void>): void, describe: (name: string, body: () => void) => void, use: (options: { viewport: { width: number, height: number } }) => void }} UiTest */
/** @typedef {(actual: unknown) => { toEqual: (expected: unknown) => void }} UiExpect */

/** The widths every page is checked at: WCAG 1.4.10's 320 px reflow, a phone, and a desktop. */
export const UI_CHECK_WIDTHS = Object.freeze([320, 412, 1280])

/** The WCAG 2.2 AA rule tags axe runs. */
export const AXE_TAGS = Object.freeze(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])

/**
 * Every layout problem on the current page, one line each; an empty array when there are none.
 * Self-contained (no imports, no closures), so Playwright can send it to the page.
 *
 *   - Every control is a target of at least `minTarget` px each way (24, WCAG 2.5.8).
 *   - No two controls are closer than `minGap` px or overlap. The default is the --space-2 token
 *     (8 px), this system's own rule.
 *   - No control is outside the viewport, unless a deliberate sideways scroll region holds it: one
 *     that scrolls sideways, sits on the screen and is focusable or a named region (a wide table in
 *     `<div role="region" aria-label="…" tabindex="0">`).
 *   - The page does not scroll sideways, and nothing in `root` runs past either edge unless such a
 *     region holds it. Clipping (`overflow: hidden`) exempts only decoration with no text.
 *
 * What a control is: buttons, fields, `<summary>`, `role="button"`, `role="switch"`, and links that
 * are not inline in running text (a link in a sentence is WCAG 2.5.8's inline exception; a link in
 * a nav row or styled as a button is a target). A control is measured where a press lands, so a
 * transparent one still counts (a Switch's opacity-0 input). A field too small on its own (a native
 * 13 px checkbox) is measured as the line of its wrapping `<label>` that a press reaches, for its
 * size and its gaps alike. Anything in an inert or aria-hidden subtree, under 2 px (visually
 * hidden), invisible, or inside a fixed element, is not measured for spill; controls in an inert or
 * aria-hidden subtree are not measured at all.
 *
 * Every `<details>` is opened first and left open (an exclusive group, `name="…"`, has its name
 * lifted while it is measured, then given back, so only one of it stays open). Dialogs are measured
 * one at a time, apart from the page: an open one as it is, a closed one opened with showModal() and
 * closed again (its `close` event fires after this returns). `root` may be a dialog.
 *
 * @param {{ minGap?: number, minTarget?: number, root?: string, spill?: boolean, dialogs?: boolean, openDetails?: boolean }} [options]
 * @returns {string[]}
 */
export function layoutProblems(options = {}) {
  const token = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--space-2"))
  const minGap = options.minGap ?? (token > 0 ? token : 8)
  const minTarget = options.minTarget ?? 24
  const root = options.root ? document.querySelector(options.root) : document.body
  if (!root) return [`no element matches ${options.root}`]
  const CONTROLS = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role="button"], [role="switch"]'
  const width = document.documentElement.clientWidth
  /** @param {Element} el */
  const nameOf = (el) => {
    const label = el.getAttribute("aria-label")?.trim()
    if (label) return label
    const by = (el.getAttribute("aria-labelledby") ?? "").split(/\s+/).filter(Boolean)
    const fromIds = by.map((id) => document.getElementById(id)?.textContent?.trim() ?? "").join(" ").trim()
    if (fromIds) return fromIds
    const labels = /** @type {HTMLInputElement} */ (el).labels
    const fromLabels = labels ? [...labels].map((l) => l.textContent?.trim() ?? "").join(" ").trim() : ""
    return fromLabels || el.textContent?.trim() || el.getAttribute("name") || el.id || ""
  }
  /** @param {Element} el */
  const name = (el) => `${el.getAttribute("data-slot") ?? el.tagName.toLowerCase()} "${nameOf(el).replace(/\s+/g, " ").slice(0, 28)}"`
  /** @param {DOMRect} box */
  const fits = (box) => box.width >= minTarget - 0.5 && box.height >= minTarget - 0.5
  /** Where a press reaches the control: its own box, or for a field too small for that, the line of
   * its wrapping <label> that is big enough (one line: a label wrapped onto two short lines is not).
   * @param {Element} el @returns {{ el: Element, box: DOMRect }} */
  const target = (el) => {
    const own = el.getBoundingClientRect()
    if (fits(own) || !el.matches("input, select, textarea")) return { el, box: own }
    const label = el.closest("label")
    const line = label ? [...label.getClientRects()].find(fits) : undefined
    return label && line ? { el: label, box: line } : { el, box: own }
  }
  /** Whether a deliberate sideways scroll region between `el` and `stop` holds it: one that scrolls
   * sideways now, sits on the screen, and can be reached by keyboard (focusable or a named region, as
   * WCAG 2.1.1 and axe's scrollable-region-focusable ask of it). An app shell that only scrolls
   * vertically computes overflow-x as auto too; it is not one, so it exempts nothing.
   * @param {Element} el @param {Element} stop */
  const held = (el, stop) => {
    for (let p = el.parentElement; p && p !== stop && p !== document.documentElement; p = p.parentElement) {
      if (!/(auto|scroll)/.test(getComputedStyle(p).overflowX) || p.scrollWidth <= p.clientWidth + 1) continue
      const box = p.getBoundingClientRect()
      const reachable = /** @type {HTMLElement} */ (p).tabIndex >= 0 || p.getAttribute("role") === "region"
      if (reachable && box.left >= -1 && box.right <= width + 1) return true
    }
    return false
  }
  /** Whether a clipping ancestor below `stop` cuts `el` off, and `el` is decoration: no text, no
   * image, no control. Clipped text is lost content (WCAG 1.4.10), so it is never exempt.
   * @param {Element} el @param {Element} stop */
  const clippedDecoration = (el, stop) => {
    if ((el.textContent ?? "").trim() || el.querySelector(`img, svg, video, canvas, ${CONTROLS}`) || el.matches(`img, svg, video, canvas, ${CONTROLS}`)) return false
    for (let p = el.parentElement; p && p !== stop && p !== document.documentElement; p = p.parentElement) {
      if (/(hidden|clip)/.test(getComputedStyle(p).overflowX)) return true
    }
    return false
  }
  /** @param {Element} el */
  const inFixed = (el) => {
    for (let p = /** @type {Element | null} */ (el); p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === "fixed") return true
    return false
  }
  /** @param {Element} scope @param {HTMLDialogElement | null} dialog */
  const crowding = (scope, dialog) => {
    const measured = [...scope.querySelectorAll(CONTROLS)].filter((el) => {
      if (el.closest("[inert], [aria-hidden=true]")) return false
      if (el.closest("dialog") !== dialog) return false
      if (typeof el.checkVisibility === "function" && !el.checkVisibility({ visibilityProperty: true })) return false
      if (el.matches("a") && getComputedStyle(el).display === "inline") return false
      const r = el.getBoundingClientRect()
      return r.width >= 2 && r.height >= 2
    })
    const targets = measured.map(target)
    const out = []
    for (const [i, el] of measured.entries()) {
      const r = el.getBoundingClientRect()
      if (!fits(targets[i].box)) out.push(`${name(el)} is ${r.width.toFixed(0)}×${r.height.toFixed(0)} px, under the ${minTarget} px target`)
      if ((r.left < -1 || r.right > width + 1) && !held(el, scope)) out.push(`${name(el)} is outside the viewport (${r.left.toFixed(0)} to ${r.right.toFixed(0)} px of ${width})`)
    }
    for (let i = 0; i < measured.length; i++) {
      for (let j = i + 1; j < measured.length; j++) {
        const a = targets[i], b = targets[j]
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue
        const dx = Math.max(0, b.box.left - a.box.right, a.box.left - b.box.right)
        const dy = Math.max(0, b.box.top - a.box.bottom, a.box.top - b.box.bottom)
        const gap = dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy)
        if (gap < minGap - 0.5) out.push(`${name(measured[i])} and ${name(measured[j])} are ${gap.toFixed(1)} px apart (at least ${minGap})`)
      }
    }
    return out
  }
  /** @type {[HTMLDetailsElement, string][]} */
  const lifted = []
  // A disclosure that grows open (Collapsible's ::details-content transition) has no animation that
  // getAnimations() reports, so it cannot be finished: its opening is switched off while the page is
  // measured, and put back afterwards. Otherwise a just-opened panel measures as still closed.
  // A constructable stylesheet, not a <style> element: CSSOM is not subject to a page's style-src, so
  // this holds under a nonce-only CSP too. If the opening still animates, the checks say so rather
  // than measure a half-open panel.
  const still = new CSSStyleSheet()
  still.replaceSync("::details-content { transition: none !important; }")
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, still]
  const release = () => (document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== still))
  const NOT_SETTLED = "a disclosure's opening could not be switched off to measure it: the checks cannot see its content"
  // Whether a transition on a disclosure of `scope` can still run: a duration over zero counts only
  // where its property (the lists cycle in step) is not `none`. Only the disclosures this call will
  // open are looked at: the page's own, and a dialog's when dialogs are measured.
  /** @param {Element} scope */
  const stillMoves = (scope) =>
    options.openDetails !== false &&
    [...scope.querySelectorAll("details")].some((d) => {
      if (options.dialogs === false && d.closest("dialog") && !(root instanceof HTMLDialogElement)) return false
      const s = getComputedStyle(d, "::details-content")
      const props = s.transitionProperty.split(",").map((v) => v.trim())
      return s.transitionDuration.split(",").some((v, i) => parseFloat(v) > 0 && props[i % props.length] !== "none")
    })
  if (stillMoves(root)) {
    release()
    return [NOT_SETTLED]
  }
  /** @param {Element} scope */
  const openDetails = (scope) => {
    if (options.openDetails === false) return
    for (const details of /** @type {NodeListOf<HTMLDetailsElement>} */ (scope.querySelectorAll("details"))) {
      const group = details.getAttribute("name")
      if (group !== null) {
        details.removeAttribute("name")
        lifted.push([details, group])
      }
      details.open = true
    }
  }
  /** @param {HTMLDialogElement} dialog */
  const measureDialog = (dialog) => {
    const wasOpen = dialog.open
    if (!wasOpen) dialog.showModal()
    try {
      openDetails(dialog)
      if (stillMoves(dialog)) return [`in dialog #${dialog.id || "(no id)"}: ${NOT_SETTLED}`]
      return crowding(dialog, dialog).map((p) => `in dialog #${dialog.id || "(no id)"}: ${p}`)
    } finally {
      if (!wasOpen) dialog.close()
    }
  }
  try {
    if (root instanceof HTMLDialogElement) return measureDialog(root)
    openDetails(root)
    if (stillMoves(root)) return [NOT_SETTLED]
    const problems = crowding(root, null)
    if (options.spill !== false) {
      if (document.documentElement.scrollWidth > width + 1) problems.push(`the page scrolls sideways: ${document.documentElement.scrollWidth} px in ${width} px`)
      for (const el of root.querySelectorAll("*")) {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || (r.right <= width + 1 && r.left >= -1)) continue
        if (el.closest("[inert], [aria-hidden=true], .sr-only, dialog")) continue
        if (typeof el.checkVisibility === "function" && !el.checkVisibility({ visibilityProperty: true })) continue
        if (inFixed(el) || held(el, root) || clippedDecoration(el, root)) continue
        const slot = el.getAttribute("data-slot")
        problems.push(`${el.tagName.toLowerCase()}${slot ? `[${slot}]` : ""} runs past the edge (${Math.round(r.left)} to ${Math.round(r.right)} px of ${width})`)
        if (problems.length > 40) break
      }
    }
    if (options.dialogs !== false) for (const dialog of root.querySelectorAll("dialog")) problems.push(...measureDialog(dialog))
    return problems
  } finally {
    for (const [details, group] of lifted) details.setAttribute("name", group)
    release()
  }
}

/**
 * Jumps every animation that ends to its end (a dialog's fade-in, a pulse that repeats three times),
 * and leaves endless ones running (a spinner), so a check never waits on one. Self-contained, for
 * page.evaluate. Returns how many it finished.
 * @param {string} [root] a selector: only animations in that element's subtree
 * @returns {number}
 */
export function finishAnimations(root) {
  const scope = root ? document.querySelector(root) : null
  if (root && !scope) return 0
  const animations = scope ? scope.getAnimations({ subtree: true }) : document.getAnimations()
  let finished = 0
  for (const animation of animations) {
    const end = animation.effect?.getComputedTiming().endTime
    if (typeof end !== "number" || !Number.isFinite(end)) continue
    try {
      animation.finish()
      finished++
    } catch {
      // A paused animation with no effect end, or one already cancelled: nothing to finish.
    }
  }
  return finished
}

/**
 * The layout problems on the page Playwright has open. It waits for the fonts (text wraps by the
 * font), then makes the viewport as tall as the page with every <details> open, so nothing scrolls:
 * a sticky bar then sits where it rests instead of pinned over the controls it floats above while
 * the page scrolls (the recipe gate measures the same way). The viewport is put back afterwards.
 * @param {UiPage} page
 * @param {Parameters<typeof layoutProblems>[0]} [options]
 * @returns {Promise<string[]>}
 */
export async function checkLayout(page, options = {}) {
  await page.evaluate(() => document.fonts.ready)
  const size = page.viewportSize()
  const height = await page.evaluate(() => {
    // As in layoutProblems: every disclosure opens at once while the page's height is read.
    const still = new CSSStyleSheet()
    still.replaceSync("::details-content { transition: none !important; }")
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, still]
    const all = [...document.querySelectorAll("details")].map((d) => /** @type {const} */ ([d, d.open, d.getAttribute("name")]))
    for (const [d] of all) {
      d.removeAttribute("name")
      d.open = true
    }
    const h = document.documentElement.scrollHeight
    for (const [d, open, group] of all) {
      d.open = open
      if (group !== null) d.setAttribute("name", group)
    }
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== still)
    return h
  })
  const grow = size !== null && height > size.height
  if (grow) await page.setViewportSize({ width: size.width, height: Math.min(height, 16384) })
  try {
    return await page.evaluate(layoutProblems, options)
  } finally {
    if (grow) await page.setViewportSize(size)
  }
}

/**
 * The WCAG 2.2 AA violations axe finds, one line each: on the page with every <details> open, then
 * inside each closed dialog, opened with showModal() in turn, each with its animations that end
 * finished first (finishAnimations; a spinner keeps spinning). Exclusive groups get their names back. Needs `@axe-core/playwright` in the
 * product (installed so that it resolves from this package: npm's hoisting does).
 * @param {UiPage} page
 * @param {{ tags?: readonly string[], disable?: string[] }} [options]
 * @returns {Promise<string[]>}
 */
export async function checkAccessibility(page, options = {}) {
  // Resolved when called, in the product's own node_modules: a bundler serving this file to a browser
  // test (where only layoutProblems runs) must not try to resolve it.
  const specifier = "@axe-core/playwright"
  let AxeBuilder
  try {
    ;({ default: AxeBuilder } = await import(/* @vite-ignore */ specifier))
  } catch (cause) {
    throw new Error("checkAccessibility needs @axe-core/playwright: add it to the product's devDependencies, pinned exactly", { cause })
  }
  /** @param {string} [include] */
  const run = async (include) => {
    let builder = new AxeBuilder({ page }).withTags([...(options.tags ?? AXE_TAGS)])
    if (include) builder = builder.include(include)
    if (options.disable?.length) builder = builder.disableRules(options.disable)
    const results = await builder.analyze()
    return results.violations.map((/** @type {{ id: string, help: string, nodes: { target: string[] }[] }} */ v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`)
  }
  // Open every <details> (lifting exclusive groups' names, given back at the end), and finish any
  // animation that ends: axe skips what it sees as hidden, and a dialog fades in from opacity 0.
  // This call's pause on disclosure motion is a stylesheet held under its own key, so putting it back
  // removes that sheet only, never one the page or another check owns.
  const key = `ui-checks-${Math.random().toString(36).slice(2)}`
  const out = []
  try {
    const closed = await page.evaluate((/** @type {string} */ k) => {
      // Disclosures open at once, so axe sees their content (see layoutProblems).
      const still = new CSSStyleSheet()
      still.replaceSync("::details-content { transition: none !important; }")
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, still]
      const win = /** @type {any} */ (window)
      ;(win.__uiChecksStills ??= new Map()).set(k, still)
      // As in layoutProblems: if the opening still animates, say so rather than check a half-open panel.
      // A duration over zero counts only where its property (the lists cycle in step) is not `none`.
      const stillMoves = () =>
        [...document.querySelectorAll("details")].some((d) => {
          const s = getComputedStyle(d, "::details-content")
          const props = s.transitionProperty.split(",").map((v) => v.trim())
          return s.transitionDuration.split(",").some((v, i) => parseFloat(v) > 0 && props[i % props.length] !== "none")
        })
      if (stillMoves()) return null
      for (const details of document.querySelectorAll("details")) {
        const group = details.getAttribute("name")
        if (group !== null) {
          details.removeAttribute("name")
          details.setAttribute("data-ui-checks-name", group)
        }
        details.open = true
      }
      // Rules that apply only to an open disclosure show now, not before.
      if (stillMoves()) return null
      return [...document.querySelectorAll("dialog")].flatMap((d, i) => (d.open ? [] : [i]))
    }, key)
    if (closed === null) return ["a disclosure's opening could not be switched off to measure it: the checks cannot see its content"]
    await page.evaluate(finishAnimations)
    out.push(...(await run()))
    for (const index of closed) {
      const id = await page.evaluate((/** @type {number} */ i) => {
        const dialog = document.querySelectorAll("dialog")[i]
        dialog.showModal()
        for (const details of dialog.querySelectorAll("details")) details.open = true
        // Rules that apply only once the modal is open show now: re-check the pause as for the page.
        const moving = [...dialog.querySelectorAll("details")].some((d) => {
          const s = getComputedStyle(d, "::details-content")
          const props = s.transitionProperty.split(",").map((v) => v.trim())
          return s.transitionDuration.split(",").some((v, i) => parseFloat(v) > 0 && props[i % props.length] !== "none")
        })
        return { id: dialog.id || "(no id)", moving }
      }, index)
      await page.evaluate(finishAnimations, "dialog:modal")
      try {
        if (id.moving) out.push(`in dialog #${id.id}: a disclosure's opening could not be switched off to measure it: the checks cannot see its content`)
        else out.push(...(await run("dialog:modal")).map((/** @type {string} */ v) => `in dialog #${id.id}: ${v}`))
      } finally {
        await page.evaluate((/** @type {number} */ i) => document.querySelectorAll("dialog")[i].close(), index)
      }
    }
  } finally {
    await page.evaluate((/** @type {string} */ k) => {
      const win = /** @type {any} */ (window)
      const still = win.__uiChecksStills?.get(k)
      if (still) {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((/** @type {CSSStyleSheet} */ x) => x !== still)
        win.__uiChecksStills.delete(k)
        if (win.__uiChecksStills.size === 0) delete win.__uiChecksStills
      }
      for (const details of document.querySelectorAll("details[data-ui-checks-name]")) {
        details.setAttribute("name", details.getAttribute("data-ui-checks-name") ?? "")
        details.removeAttribute("data-ui-checks-name")
      }
    }, key)
  }
  return [...new Set(out)]
}

/** A page whose every answer is waited for no longer than STEP_LIMIT_MS (see limited). The helpers of the focus and
 * state checks take only this one, so a call that could wait for ever does not type-check.
 * @typedef {{ limited: true, run: string, settled: () => Promise<void>, evaluate: UiPage["evaluate"], press: (key: string) => Promise<void>, mouse: UiMousePage["mouse"] }} LimitedPage */

/** Where a page object keeps a key press that a check gave up on, until it and the blur after it are done. */
const PRESSING = Symbol.for("@tanksterai/css ui-checks: a key press still to land")

/** The longest one step of the focus or state check may take. A step takes about 60 ms; this is far above a slow
 * machine's, and below the 30 s a Playwright test gets by default, so the reason is said before the test ends. */
const STEP_LIMIT_MS = 10_000

/**
 * The page, with a time limit on each step, measured here and not in the page: a page whose clock is stopped
 * (Playwright's `page.clock.pauseAt()`, virtual time paused over CDP) runs no timer and no animation frame, so
 * a limit of its own would never end either.
 *
 * Giving up on a step does not stop it: a page that a script blocks runs it later. So what a step may have done
 * is always undone by another step sent after it, whether or not the first one answered: the browser runs them
 * in the order they were sent. Once one step is late the rest only undo, so they are waited for just a second.
 * What the caller gets is the first error (see undoAfter).
 *
 * A key press is several events (Shift+Tab is four), and those still to come when a step is given up on can
 * follow the clean-up and move focus: a late press is followed by a blur of its own. The next check on the same
 * page object waits for both (`settled`), so neither lands during it. The blur cannot tell whose focus it takes.
 * @param {UiPage} page
 * @param {string} check the check's name, for the error
 * @returns {LimitedPage}
 */
function limited(page, check) {
  let limit = STEP_LIMIT_MS
  const run = Math.random().toString(36).slice(2)
  // Kept on the page object, not in the page or this module: the press is outstanding in this process.
  const held = /** @type {any} */ (page)
  /** @template T @param {Promise<T>} step @returns {Promise<T>} */
  const within = async (step) => {
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    let timer
    // This step's own limit: another step that runs late meanwhile does not change it.
    const ms = limit
    const late = new Promise((_, reject) => {
      timer = setTimeout(() => {
        limit = 1000
        reject(new Error(`${check}: the page did not answer within ${ms === 1000 ? "1 second" : `${ms / 1000} seconds`}, so it was not checked. The check waits for animation frames and timers in the page, and they never come while its clock is stopped (Playwright's page.clock.pauseAt(), or virtual time paused over CDP): let it run first, with page.clock.resume(). If the clock runs, a script is blocking the page.`))
      }, ms)
    })
    try {
      return await /** @type {Promise<T>} */ (Promise.race([step, late]))
    } finally {
      clearTimeout(timer)
    }
  }
  return {
    limited: true,
    run,
    settled: async () => {
      if (held[PRESSING]) await within(held[PRESSING])
    },
    evaluate: (fn, arg) => within(page.evaluate(fn, arg)),
    press: (key) => {
      const sent = /** @type {UiKeyboardPage} */ (page).keyboard.press(key)
      return within(sent).catch((/** @type {unknown} */ error) => {
        // Never waited for: it happens when the page answers. A press that failed itself sends nothing.
        held[PRESSING] = sent.then(() => page.evaluate(blurFocus, run)).catch(() => {})
        throw error
      })
    },
    mouse: {
      move: (x, y) => within(/** @type {UiMousePage} */ (page).mouse.move(x, y)),
      down: () => within(/** @type {UiMousePage} */ (page).mouse.down()),
      up: () => within(/** @type {UiMousePage} */ (page).mouse.up()),
    },
  }
}

/**
 * Takes focus off whatever has it, inside open shadow roots and same-origin frames too. Runs in the page. Does
 * nothing while a check other than `run` is on the page.
 * @param {string} run the mark of the check that asks
 */
function blurFocus(run) {
  const w = /** @type {any} */ (window)
  if (w.__uiChecksOpened && w.__uiChecksOpened.run !== run) return
  /** @type {any[]} */
  const chain = []
  for (let el = /** @type {any} */ (document.activeElement); el; el = el.shadowRoot?.activeElement ?? el.contentDocument?.activeElement) chain.push(el)
  for (const el of chain.reverse()) el.blur?.()
}

/** Says on a clean-up's error that the page may still be changed, once. @param {unknown} error */
function notPutBack(error) {
  if (!(error instanceof Error) || error.message.includes("may not be put back yet")) return
  const before = error.message
  error.message += " The page may not be put back yet: a clean-up step failed. One that got no answer was still sent, and runs if the page answers."
  // The stack repeats the message, and is what some reporters print.
  error.stack = error.stack?.replace(before, () => error.message)
}

/** Runs a clean-up step after steps that all succeeded. @param {() => Promise<unknown>} undo */
async function putBack(undo) {
  try {
    await undo()
  } catch (error) {
    notPutBack(error)
    throw error
  }
}

/**
 * Undoes what a failed step may have done, then throws that step's error. A clean-up that fails too is kept on it,
 * in `cleanupErrors`, and its message then says the page may not be put back yet: never one in place of the cause.
 * @param {unknown} error what the step threw
 * @param {() => Promise<unknown>} undo
 * @returns {Promise<never>}
 */
async function undoAfter(error, undo) {
  await undo().catch((/** @type {unknown} */ failure) => {
    if (!(error instanceof Error)) return
    const kept = /** @type {Error & { cleanupErrors?: unknown[] }} */ (error)
    ;(kept.cleanupErrors ??= []).push(failure)
    notPutBack(kept)
  })
  throw error
}

/**
 * Opens every closed `<details>` in the document at once, so the focus and state checks see what it holds,
 * and keeps the closed dialogs, returning how many. restoreDisclosures puts it all back. Throws when a check is
 * already running on the page.
 * @param {LimitedPage} page
 * @param {string} run this check's own mark, so that only it puts back what it opened
 * @returns {Promise<number>}
 */
async function openDisclosures(page, run) {
  const closed = await page.evaluate((/** @type {string} */ run) => {
    const w = /** @type {any} */ (window)
    // Two checks at once would share the markers and the press guard, and undo each other's changes.
    if (w.__uiChecksOpened) return null
    const still = new CSSStyleSheet()
    still.replaceSync("::details-content { transition: none !important; }")
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, still]
    // An exclusive group (`name`) would close one as the next opens, so names come off meanwhile.
    const opened = [...document.querySelectorAll("details")].map((d) => /** @type {const} */ ([d, d.open, d.getAttribute("name")]))
    for (const [d] of opened) d.removeAttribute("name")
    for (const [d] of opened) d.open = true
    // The dialogs themselves, not their positions: a handler may add or move one while the check runs.
    const dialogs = [...document.querySelectorAll("dialog")].filter((d) => !d.open)
    w.__uiChecksOpened = { run, still, opened, dialogs, showing: null }
    return dialogs.length
  }, run)
  if (closed === null) throw new Error("another UI check is still running on this page: run one check per page at a time (await each, or give each its own page)")
  return closed
}

/** @param {LimitedPage} page @param {string} run the mark openDisclosures was given */
async function restoreDisclosures(page, run) {
  await page.evaluate((/** @type {string} */ run) => {
    const w = /** @type {any} */ (window)
    if (w.__uiChecksOpened?.run !== run) return
    const { still, opened } = w.__uiChecksOpened
    // First, so a restore that fails part-way does not leave every later check on this page refused.
    delete w.__uiChecksOpened
    for (const [d, open, name] of opened) {
      d.open = open
      if (name !== null) d.setAttribute("name", name)
    }
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== still)
  }, run)
}

/**
 * Runs `body` on the page, then inside each closed dialog, opened with showModal() in turn.
 * @param {LimitedPage} page
 * @param {(dialog: number | null, where: string) => Promise<void>} body `dialog` is the open one's place in `__uiChecksOpened.dialogs`
 */
async function pageAndDialogs(page, body) {
  const { run } = page
  // Before anything is changed: there is nothing to put back if this gets no answer.
  await page.settled()
  try {
    const closed = await openDisclosures(page, run)
    await body(null, "")
    for (let index = 0; index < closed; index++) {
      try {
        const id = await page.evaluate((/** @type {number} */ i) => {
          const opened = /** @type {any} */ (window).__uiChecksOpened
          const dialog = opened?.dialogs[i]
          if (!dialog?.isConnected || dialog.open) return null
          opened.showing = dialog
          dialog.showModal()
          document.getAnimations().forEach((a) => { try { a.finish() } catch { /* endless */ } })
          return dialog.id || "(no id)"
        }, index)
        if (id !== null) await body(index, `in dialog #${id}: `)
      } catch (error) {
        await undoAfter(error, () => closeDialog(page))
      }
      await putBack(() => closeDialog(page))
    }
  } catch (error) {
    await undoAfter(error, () => restoreDisclosures(page, run))
  }
  await putBack(() => restoreDisclosures(page, run))
}

/** Closes the dialog pageAndDialogs opened. @param {LimitedPage} page */
async function closeDialog(page) {
  // Only the one opened there: `showing` is empty when the dialog was already open or is gone.
  await page.evaluate(() => {
    const opened = /** @type {any} */ (window).__uiChecksOpened
    opened?.showing?.close()
    if (opened) opened.showing = null
  })
}

/**
 * Presses Tab through the page, as a keyboard user does, and reports each stop that shows no focus
 * indicator, or one too faint to count. Each candidate (the control, a parent, a following sibling such
 * as a styled label, the nearest `data-slot`) is compared before and after focus, so a permanent ring or
 * shadow never counts: only an outline or shadow ring that focus adds, or a border whose colour changes
 * on focus. What focus adds must be painted at 85% opacity or more (a policy threshold of this check,
 * ancestor opacity included) and reach the 3:1 of WCAG 2.2 SC 1.4.11 against the surface beside it, so
 * a ring offset in the background's own colour never stands in for the ring. A border must reach 3:1
 * against both its unfocused colour and the surface, or the surface alone where focus draws it. What nobody can see is no indicator: on a hidden
 * element or a screen-reader-only label, thinner than 1 px, cut off by the element's own `clip-path`, or
 * outside the element with no room for it on any side of an ancestor that clips. Nor is one that a parent or
 * slot also shows for another control it holds, which does not say which of them has focus. The surface is every ancestor's background colour
 * composited in order over white; images, gradients and backdrop filters are not measured, so contrast
 * over glass stays with the token contract. A colour it cannot parse fails ("unparsed").
 *
 * Stops are told apart by element identity. The walk follows focus into open shadow roots and
 * same-origin frames; a cross-origin frame is reported as not checked. Several Tab presses inside one
 * control (a date or time input) count as one stop. It blurs and refocuses each stop once, so focus and
 * blur handlers run. It ends when Tab leaves the page or wraps to the first stop, reports any other
 * return to an earlier stop, a control that gives focus away within 50 ms of getting it (WCAG failure F55), and
 * says so when it stops at `maxStops` (default 60, a positive integer) with stops left unchecked. Every
 * `<details>` is opened first, and each closed dialog is opened and walked in turn; popovers and what a
 * script renders on demand are not opened.
 *
 * A focusable group that hands focus to its active item (roving focus) is reported as giving focus away, because
 * the check cannot tell it from a control that does: put `tabindex="0"` on the active item, not on the group.
 *
 * It recognises an outline, a `box-shadow` ring with a spread and a border that changes colour. Other ways to
 * show focus fail here though a person may see them: a ring on `::before` or `::after`, a border that only
 * gets thicker, inverted colours, a heavier underline, a colour that only shows against a gradient. A frame
 * with nothing to focus in it fails as a stop with no indicator.
 *
 * One check at a time on a page: a second one started before the first ends, `checkInteractionStates` included, is
 * refused with an error. The page's clock must be running: when a step gets no answer for 10 seconds the check
 * throws and says so. If putting the page back fails as well, the error says the page may not be put back yet.
 * @param {UiKeyboardPage} page
 * @param {{ maxStops?: number }} [options]
 * @returns {Promise<string[]>}
 */
export async function checkFocusIndicators(page, options = {}) {
  const maxStops = options.maxStops ?? 60
  if (!Number.isInteger(maxStops) || maxStops < 1) throw new RangeError(`checkFocusIndicators: maxStops must be a positive integer, got ${maxStops}`)
  if (!page.keyboard) throw new TypeError("checkFocusIndicators needs a page with a keyboard (Playwright's page)")
  const steps = limited(page, "checkFocusIndicators")
  /** @type {string[]} */
  const out = []
  let stops = 0
  let cut = false
  await pageAndDialogs(steps, async (dialog, where) => {
    const walk = await walkStops(steps, maxStops, dialog !== null).catch((/** @type {unknown} */ error) => undoAfter(error, () => forgetStops(steps, true)))
    await putBack(() => forgetStops(steps))
    stops += walk.stops
    cut ||= walk.truncated
    out.push(...walk.problems.map((p) => where + p))
  })
  if (stops === 0 && !cut) out.push("no focusable control was reached by Tab: nothing was checked, so the page cannot pass")
  return [...new Set(out)]
}

/**
 * Takes out everything walkStops put on the page, its listener in every frame included.
 * @param {LimitedPage} page
 * @param {boolean} [failed] the walk failed part-way, maybe with focus on a stop: take it off too
 */
async function forgetStops(page, failed = false) {
  const forgotten = page.evaluate(() => {
    const w = /** @type {any} */ (window)
    for (const view of w.__uiChecksViews ?? []) {
      // A frame that has gone to another origin since took its listener with it, and refuses to be asked.
      try { view.removeEventListener("focus", w.__uiChecksLanding, true) } catch { /* cross-origin now */ }
    }
    for (const key of ["__uiChecksStops", "__uiChecksPrevious", "__uiChecksLanded", "__uiChecksLanding", "__uiChecksViews", "__uiChecksWatch", "__uiChecksWithin", "__uiChecksGave", "__uiChecksWalk"]) delete w[key]
  })
  // Sent without waiting for the first: a page too busy to answer that one still runs both.
  await Promise.all([forgotten, failed ? page.evaluate(blurFocus, page.run) : undefined])
}

/**
 * One walk through the Tab order, from the top of the page (or of the modal dialog that is open).
 * @param {LimitedPage} page
 * @param {number} maxStops
 * @param {boolean} modal Focus starts inside a modal dialog, on whatever it focused as it opened, and the
 *   point Tab starts from cannot be put before that: the walk goes on once round, to the stops before it.
 * @returns {Promise<{ stops: number, truncated: boolean, problems: string[] }>}
 */
async function walkStops(page, maxStops, modal) {
  let laps = modal ? 1 : 0
  /** @type {string[]} */
  const out = []
  // Start before the first stop even when the page autofocused something: blur it and move the
  // sequential-focus starting point to the top of the document.
  await page.evaluate(async () => {
    // The browser applies `autofocus` in the next rendering update, just before that update's animation frame
    // callbacks, so a page that has only just loaded may not have focused it yet. Blurred too early, focus lands
    // there after the reset, and the first Tab leaves it: a false F55. A hidden page renders no frames.
    // One frame is not enough while a stylesheet is still loading: it can hold autofocus back past this frame, so
    // a check started then can still report that F55. Start it once the page has loaded (page.goto waits for that).
    const w = /** @type {any} */ (window)
    const walk = (w.__uiChecksWalk = {})
    if (document.visibilityState === "visible") await new Promise((done) => requestAnimationFrame(done))
    // The frame came after the check gave up on it and forgetStops ran: leave the page as it was put back.
    if (w.__uiChecksWalk !== walk) return
    w.__uiChecksStops = []
    w.__uiChecksPrevious = null
    w.__uiChecksLanded = null
    w.__uiChecksGave = []
    // The control this Tab first landed on, even if a handler of its own sent focus away again. A focus guard
    // (aria-hidden, there to pass focus on) is not a control, and nor is a frame that focus went on into.
    w.__uiChecksLanding = (/** @type {FocusEvent} */ e) => {
      const target = /** @type {any} */ (e.composedPath()[0])
      // The frame's own Element: a node of another document is no instance of this one's.
      if (!(target instanceof /** @type {any} */ (e.currentTarget).Element) || target.closest('[aria-hidden="true"]')) return
      if (!w.__uiChecksLanded || w.__uiChecksWithin(target, w.__uiChecksLanded)) w.__uiChecksLanded = target
    }
    /** Whether a node is in the document of this frame, or of a frame inside it. */
    w.__uiChecksWithin = (/** @type {Element} */ node, /** @type {Element} */ frame) => {
      for (let f = node.ownerDocument.defaultView?.frameElement; f; f = f.ownerDocument.defaultView?.frameElement) if (f === frame) return true
      return false
    }
    // A focus event stays in its own document, so listen in each same-origin one, frames in shadow roots included.
    // Called again before each Tab for frames that came or loaded since: adding the same listener twice adds one.
    w.__uiChecksViews = new Set()
    w.__uiChecksWatch = (/** @type {Document | ShadowRoot} */ root) => {
      if (root.nodeType === Node.DOCUMENT_NODE) {
        const view = /** @type {Document} */ (root).defaultView
        view?.addEventListener("focus", w.__uiChecksLanding, true)
        w.__uiChecksViews.add(view)
      }
      for (const n of root.querySelectorAll("*")) {
        const inner = n.shadowRoot ?? (n.tagName === "IFRAME" ? /** @type {HTMLIFrameElement} */ (n).contentDocument : null)
        if (inner) w.__uiChecksWatch(inner)
      }
    }
    w.__uiChecksWatch(document)
    const active = /** @type {HTMLElement | null} */ (document.activeElement)
    active?.blur()
    const selection = getSelection()
    selection?.removeAllRanges()
    selection?.collapse(document.body, 0)
  })
  // A date-time input takes about seven presses; far more than that on one element is a trap.
  const MAX_PRESSES_PER_STOP = 12
  let stops = 0
  let repeats = 0
  let ended = false
  let truncated = false
  for (let press = 0; press < (maxStops + 1) * MAX_PRESSES_PER_STOP; press++) {
    await page.press("Tab")
    const verdict = await page.evaluate(async (/** @type {number} */ limit) => {
      const w = /** @type {any} */ (window)
      const landed = w.__uiChecksLanded
      w.__uiChecksLanded = null
      w.__uiChecksWatch(document)
      const nameOf = (/** @type {Element} */ n) => {
        const slot = n.closest("[data-slot]")?.getAttribute("data-slot") ?? ""
        return `${n.tagName.toLowerCase()}${slot ? `[data-slot=${slot}]` : ""}${n.id ? `#${n.id}` : ""}`
      }
      // The focused element, through open shadow roots and same-origin frames.
      let el = /** @type {any} */ (document.activeElement)
      let foreign = false
      for (;;) {
        if (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
        else if (el?.tagName === "IFRAME") {
          const inner = el.contentDocument
          if (!inner) {
            foreign = true
            break
          }
          if (!inner.activeElement || inner.activeElement === inner.body) break
          el = inner.activeElement
        } else break
      }
      // A frame that still has focus after its control gave it away is not a stop of its own.
      if (!el || el === document.body || el === document.documentElement || (landed && w.__uiChecksWithin(landed, el))) {
        if (!landed || w.__uiChecksStops.includes(landed)) return { state: "left" }
        if (w.__uiChecksStops.length >= limit) return { state: "truncated" }
        w.__uiChecksStops.push(landed)
        w.__uiChecksPrevious = null
        return { state: "threw", name: nameOf(landed) }
      }
      // It landed on one control and is on another: the first gave it away. Said once, however often Tab returns.
      const from = landed && landed !== el && landed.isConnected && !w.__uiChecksGave.includes(landed) ? nameOf(landed) : null
      if (from !== null) w.__uiChecksGave.push(landed)
      if (el === w.__uiChecksPrevious) return { state: "same", from }
      w.__uiChecksPrevious = el
      const name = nameOf(el)
      const index = w.__uiChecksStops.indexOf(el)
      if (index === 0) return { state: "wrapped", from }
      if (index > 0) return { state: "back", name, from }
      if (w.__uiChecksStops.length >= limit) return { state: "truncated", from }
      w.__uiChecksStops.push(el)
      if (foreign) return { state: "foreign", name, from }

      const doc = el.ownerDocument
      const view = doc.defaultView
      const settle = () => doc.getAnimations().forEach((/** @type {Animation} */ a) => { try { a.finish() } catch { /* endless */ } })
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d", { willReadFrequently: true }))
      /** The colour as [r, g, b, alpha 0 to 1], or null when the browser rejects it (two sentinels both survive). */
      const rgba = (/** @type {string} */ colour) => {
        ctx.fillStyle = "#123456"
        ctx.fillStyle = colour
        const first = ctx.fillStyle
        ctx.fillStyle = "#654321"
        ctx.fillStyle = colour
        if (first === "#123456" && ctx.fillStyle === "#654321") return null
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
        return [r, g, b, a / 255]
      }
      const over = (/** @type {number[]} */ top, /** @type {number[]} */ under, alpha = top[3]) => [0, 1, 2].map((i) => top[i] * alpha + under[i] * (1 - alpha))
      /** WCAG relative-luminance contrast of two opaque RGB triples. */
      const contrast = (/** @type {number[]} */ x, /** @type {number[]} */ y) => {
        const lum = (/** @type {number[]} */ c) => {
          const [r, g, b] = c.map((v) => {
            const n = v / 255
            return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4
          })
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const [hi, lo] = [lum(x), lum(y)].sort((p, q) => q - p)
        return (hi + 0.05) / (lo + 0.05)
      }
      /** The parent, stepping out of a shadow root or a frame. */
      const up = (/** @type {any} */ n) => n.parentElement ?? n.getRootNode()?.host ?? n.ownerDocument?.defaultView?.frameElement ?? null
      /** What is painted behind and under a node: every background from the root down, over white. */
      const surfaceOf = (/** @type {Element | null} */ node) => {
        const chain = []
        for (let n = node; n; n = up(n)) chain.unshift(n)
        let surface = [255, 255, 255]
        for (const n of chain) {
          const c = rgba(getComputedStyle(n).backgroundColor)
          if (c && c[3] > 0) surface = over(c, surface)
        }
        return surface
      }
      /** Opacity the node paints with: its own times every ancestor's. */
      const opacityOf = (/** @type {Element} */ node) => {
        let o = 1
        for (let n = /** @type {Element | null} */ (node); n; n = up(n)) o *= parseFloat(getComputedStyle(n).opacity)
        return o
      }
      /** Whether an ancestor's overflow leaves no room on any side of this box. @param {Element} node @param {DOMRect} box */
      const clippedAround = (node, box) => {
        for (let n = node.parentElement; n && n !== doc.body && n !== doc.documentElement; n = n.parentElement) {
          const o = view.getComputedStyle(n)
          if (o.overflowX === "visible" && o.overflowY === "visible") continue
          const edge = n.getBoundingClientRect()
          const room = [box.left - edge.left - n.clientLeft, box.top - edge.top - n.clientTop, edge.left + n.clientLeft + n.clientWidth - box.right, edge.top + n.clientTop + n.clientHeight - box.bottom]
          if (room.every((px) => px < 1)) return true
        }
        return false
      }
      const FOCUSABLE = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex^="-"])'
      /** The other controls a parent or slot holds, which a person can reach too. @param {Element} n */
      const rivals = (n) => (n === el || !n.contains(el) ? [] : [...n.querySelectorAll(FOCUSABLE)].filter((c) => c !== el && !c.contains(el) && !c.matches(":disabled") && !c.closest("[inert]") && c.getClientRects().length > 0 && view.getComputedStyle(c).visibility === "visible"))
      /** @param {Element} node */
      const read = (node) => {
        const s = view.getComputedStyle(node)
        const box = node.getBoundingClientRect()
        // A computed outline on a box that paints nothing (display: none, visibility: hidden, or the 1 px of a
        // screen-reader-only label) is not an indicator anyone sees.
        const paints = box.width > 1 && box.height > 1 && s.visibility === "visible"
        // What is drawn outside the box needs somewhere to show: not clipped by the node itself, nor flush on
        // all four sides with an ancestor that clips (`overflow`; a fixed box escapes its ancestors').
        const outside = s.clipPath === "none" && (s.position === "fixed" || !clippedAround(node, box))
        /** @type {{ sig: string, colour: string, inside: boolean }[]} */
        const layers = []
        if (paints && s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 1 && (outside || parseFloat(s.outlineOffset) < 0))
          layers.push({ sig: `outline|${s.outlineWidth}|${s.outlineStyle}|${s.outlineColor}`, colour: s.outlineColor, inside: parseFloat(s.outlineOffset) < 0 })
        if (paints && s.boxShadow !== "none") {
          for (const part of s.boxShadow.split(/,(?![^(]*\))/)) {
            const lengths = part.match(/(-?[\d.]+)px/g)?.map((/** @type {string} */ v) => parseFloat(v)) ?? []
            const colour = part.match(/(?:rgba?|color|oklab|oklch|lab|lch|hsla?)\([^)]*\)/)?.[0]
            const inside = /\binset\b/.test(part)
            if (lengths.length >= 4 && lengths[3] >= 1 && colour && (outside || inside)) layers.push({ sig: `shadow|${part.trim()}`, colour, inside })
          }
        }
        const sides = ["Top", "Right", "Bottom", "Left"].map((side) => ({
          colour: /** @type {any} */ (s)[`border${side}Color`],
          drawn: paints && /** @type {any} */ (s)[`border${side}Style`] !== "none" && parseFloat(/** @type {any} */ (s)[`border${side}Width`]) > 0,
        }))
        return { layers, sides }
      }
      const nodes = [...new Set([el, el.parentElement, el.nextElementSibling, ...(el.nextElementSibling?.querySelectorAll("*") ?? []), el.closest("[data-slot]")].filter((n) => n))].map((n) => /** @type {Element} */ (n))
      settle()
      const focused = nodes.map(read)
      el.blur()
      settle()
      const unfocused = nodes.map(read)
      // What a parent or slot also shows for another of its controls does not say that this one has focus.
      const others = nodes.map((node, k) =>
        JSON.stringify(focused[k]) === JSON.stringify(unfocused[k])
          ? []
          : rivals(node).map((c) => {
              /** @type {HTMLElement} */ (c).focus()
              settle()
              return read(node)
            }),
      )
      el.focus()
      settle()
      let strength = 0
      let unparsed = false
      /** @type {number | null} */
      let lowContrast = null
      /** @type {number | null} */
      let weakBorder = null
      nodes.forEach((node, k) => {
        const o = opacityOf(node)
        const outside = surfaceOf(up(node))
        const inside = surfaceOf(node)
        const before = new Set([unfocused[k], ...others[k]].flatMap((r) => r.layers.map((l) => l.sig)))
        for (const layer of focused[k].layers) {
          if (before.has(layer.sig)) continue
          const c = rgba(layer.colour)
          if (c === null) {
            unparsed = true
            continue
          }
          const surface = layer.inside ? inside : outside
          const painted = c[3] * o
          const ratio = contrast(over(c, surface, painted), surface)
          if (painted >= 0.85 && ratio < 3) lowContrast = lowContrast === null ? ratio : Math.max(lowContrast, ratio)
          else strength = Math.max(strength, painted)
        }
        focused[k].sides.forEach((side, j) => {
          const rest = unfocused[k].sides[j]
          const same = (/** @type {{ colour: string, drawn: boolean }} */ s) => s.drawn && s.colour === side.colour
          if (!side.drawn || same(rest) || others[k].some((r) => same(r.sides[j]))) return
          const now = rgba(side.colour)
          // A border that only appears on focus has no colour to differ from, just the surface.
          const was = rest.drawn ? rgba(rest.colour) : [0, 0, 0, 0]
          if (now === null || was === null) {
            unparsed = true
            return
          }
          // A state indicator needs contrast against the adjacent colours (WCAG 1.4.11): the colour it
          // replaces and the surface. A barely different border is reported as weak, with the ratio.
          const painted = over(now, inside, now[3] * o)
          const ratio = Math.min(rest.drawn ? contrast(painted, over(was, inside, was[3] * o)) : Infinity, contrast(painted, outside))
          if (ratio < 3) weakBorder = weakBorder === null ? ratio : Math.max(weakBorder, ratio)
          else strength = Math.max(strength, now[3] * o)
        })
      })
      // A handler may send focus away a moment later rather than at once.
      const walk = w.__uiChecksWalk
      await new Promise((done) => setTimeout(done, 50))
      const lost = el.isConnected && el.getRootNode().activeElement !== el
      // Not when the check has given up on this step meanwhile and forgetStops ran.
      if (w.__uiChecksWalk === walk) w.__uiChecksLanded = null
      return { state: "stop", strength, unparsed, lowContrast, weakBorder, name, lost, from }
    }, maxStops)

    const F55 = "as soon as it arrives, so nobody can use it from the keyboard (WCAG failure F55)"
    if (verdict.from) out.push(`focus leaves ${verdict.from} ${F55}`)
    if (verdict.state === "same") {
      if (++repeats < MAX_PRESSES_PER_STOP) continue
      out.push("Tab stayed on one element (a focus trap): later stops were not checked")
      ended = true
      break
    }
    repeats = 0
    // Right after the reset the first Tab can land on the browser's own UI rather than the page.
    if (verdict.state === "left" && (press === 0 || laps-- > 0)) continue
    if (verdict.state === "left" || verdict.state === "wrapped") {
      ended = true
      break
    }
    if (verdict.state === "back") {
      out.push(`Tab went back to ${verdict.name} before leaving the page (a focus trap, or the page changed while it was walked): later stops were not checked`)
      ended = true
      break
    }
    if (verdict.state === "truncated") {
      truncated = true
      break
    }
    stops++
    if (verdict.state === "threw" || verdict.lost) out.push(`focus leaves ${verdict.name} ${F55}`)
    if (verdict.state === "foreign") out.push(`focus moved into a cross-origin frame (${verdict.name}): the controls inside it were not checked`)
    if (verdict.state !== "stop" || verdict.strength >= 0.85) continue
    if (verdict.unparsed) out.push(`focus indicator on ${verdict.name} has a colour the check cannot parse (unparsed)`)
    else if (verdict.weakBorder !== null) out.push(`focus border on ${verdict.name} changes to a colour only ${verdict.weakBorder.toFixed(2)}:1 from its unfocused state and surface: too weak for 3:1 (SC 1.4.11)`)
    else if (verdict.lowContrast !== null) out.push(`focus indicator on ${verdict.name} reaches only ${verdict.lowContrast.toFixed(2)}:1 against its surface: too weak for 3:1 (SC 1.4.11)`)
    else if (verdict.strength === 0) out.push(`no visible focus indicator on ${verdict.name}`)
    else out.push(`focus indicator on ${verdict.name} is painted at ${Math.round(verdict.strength * 100)}% opacity: below this check's 85% (SC 1.4.11)`)
  }
  if (truncated) out.push(`focus check stopped after ${maxStops} Tab stops with more left unchecked: raise maxStops`)
  else if (!ended) out.push("focus check did not reach the end of the page: later stops were not checked")
  return { stops, truncated, problems: out }
}

/**
 * Controls whose hover and press need no visible change of their own. Text-entry fields and textarea show
 * the I-beam cursor and their focus ring as their interaction, so they are exempt. Range and colour inputs
 * change their value on press, which is not a look, so they are exempt. What is already chosen (a checked
 * radio, the selected tab, the current page's link) has nothing left to do, so it is exempt too. Hidden
 * inputs are not controls.
 * Anything a product marks with `data-hover-exempt` is exempt too. A product may add selectors through the
 * `hoverExempt` option; the list is never shortened. Everything else that is interactive must change, a
 * native select included.
 */
export const HOVER_EXEMPT = [
  'input:not([type]), input[type="text"], input[type="email"], input[type="password"], input[type="search"], input[type="tel"], input[type="url"], input[type="number"], input[type="date"], input[type="datetime-local"], input[type="month"], input[type="time"], input[type="week"]',
  'input[type="hidden"]',
  "textarea",
  'input[type="range"], input[type="color"]',
  'input[type="radio"]:checked, [role="radio"][aria-checked="true"], [role="tab"][aria-selected="true"], [aria-current]:not([aria-current="false"])',
  "[data-hover-exempt]",
]

/**
 * Makes `checkInteractionStates` stop presses before any of the page's own handlers: call it before
 * `page.goto`. It adds a script that runs in each new document ahead of the page's scripts and puts the
 * cancelling listeners on `window` first; they do nothing until the check switches them on.
 * @param {{ addInitScript(script: () => void): Promise<unknown> }} page Playwright's page
 */
export async function guardInteractions(page) {
  await page.addInitScript(() => {
    const guard = { on: false }
    Object.defineProperty(window, "__uiChecksGuard", { value: guard })
    for (const name of ["click", "submit", "pointerdown", "pointerup", "mousedown", "mouseup", "auxclick", "dblclick"])
      window.addEventListener(name, (e) => {
        if (!guard.on) return
        e.preventDefault()
        e.stopImmediatePropagation()
      }, true)
  })
}

/**
 * Moves the mouse over each interactive control and presses it, and reports the ones whose look does not
 * change: hovering must change colour, background, border, shadow, outline, text decoration, opacity or
 * transform (`scale`, `translate` and `rotate` too); pressing (mouse down) must change it again from the hovered look. A colour counts as changed
 * from 8/255 per channel; other values compare as written. The control, its parent, its next sibling (a
 * styled label) and its nearest `data-slot` are all measured, so a control styled by its wrapper counts.
 * Disabled controls (`disabled` or `aria-disabled="true"`) are not hovered; they must be marked inactive
 * (a faded look, `cursor: not-allowed` or `pointer-events: none`), must not show the pointer cursor, and
 * must not trap focus: a native disabled control is never focusable, and an `aria-disabled` one that can
 * be focused must let Tab move on. Controls in `HOVER_EXEMPT` (and `hoverExempt`) skip hover and press.
 * Only what is painted counts: a colour of an outline, border or decoration that is not drawn, or of a
 * hidden element, is no change, and nor is a text colour where there are no words or icon to take it. Elements are compared by identity, so a handler may add or remove nodes;
 * a control that is itself removed or replaced is reported, and one that something covers once it is hovered is
 * reported and not pressed.
 * Clicks, submits and pointer and mouse down, up and double-click events are cancelled in the capture
 * phase while it runs. On a page that was already open, a capture listener the page itself put on `window`
 * runs first and is not stopped: call `guardInteractions(page)` before `page.goto` (`defineUiChecks` does)
 * and it is. Hover, focus and key handlers always run, so use test data, never a live account.
 * It uses a real mouse, so `:hover` and `:active` apply, and a control covered by another element at its
 * centre is reported.
 * A focusable region that is not a control (a scrolling table, a tab panel) has nothing to press and is not
 * asked for either change. Nor is an element made clickable with `tabindex` and a script but no role: the
 * check cannot tell it from such a region, so give it its role or, better, use a `button`. A page with
 * nothing to hover or press, only exempt or disabled controls, says so rather than pass. Every `<details>` is opened first, and each closed dialog is opened and checked in
 * turn; popovers are not, and a closed shadow root cannot be seen into. A page with no control at all is reported, and so are controls in an open shadow
 * root or a frame, which it cannot measure.
 * It does not see every change a person might. A control that answers only with one of these fails here, though it
 * is not at fault: `fill-opacity`, `stroke-opacity`, a gradient's colours, a shape's own geometry (`r`, `d`),
 * `text-shadow`, `font-weight` or `background-position`. Give it a listed change too, or exempt it. And it can
 * count a colour nobody sees: a fill at zero `fill-opacity`, or on a path that
 * encloses nothing yet is not one plain line (a slanted line in several segments, two lines that cross, a rotated `H` line).
 * One check at a time on a page: a second one started before the first ends, `checkFocusIndicators` included, is refused with an error.
 * The page's clock must be running: when a step gets no answer for 10 seconds the check throws and says so.
 * Stops at `maxControls` (default 200, a positive integer) and says so.
 * @param {UiMousePage} page
 * @param {{ hoverExempt?: string[], maxControls?: number }} [options]
 * @returns {Promise<string[]>}
 */
export async function checkInteractionStates(page, options = {}) {
  const maxControls = options.maxControls ?? 200
  if (!Number.isInteger(maxControls) || maxControls < 1) throw new RangeError(`checkInteractionStates: maxControls must be a positive integer, got ${maxControls}`)
  const exempt = [...HOVER_EXEMPT, ...(options.hoverExempt ?? [])].join(",")
  /** @type {string[]} */
  const out = []
  let checked = 0
  let asked = 0
  let more = false
  const steps = limited(page, "checkInteractionStates")
  await pageAndDialogs(steps, async (dialog, where) => {
    const round = await pressControls(steps, { exempt, limit: maxControls - checked, dialog })
    checked += round.count
    asked += round.asked
    more ||= round.more
    out.push(...round.problems.map((p) => where + p))
  })
  if (checked === 0 && !more && !out.length) out.push("no interactive control was found: nothing was checked, so the page cannot pass")
  else if (asked === 0 && !more && !out.length) out.push("only exempt or disabled controls were found: no hover or press was measured")
  if (more) out.push(`stopped after ${maxControls} controls with more left unchecked; raise maxControls`)
  return out
}

/**
 * Takes out everything pressControls put on the page: presses reach it again.
 * @param {LimitedPage} page
 */
async function forgetPresses(page) {
  await page.evaluate(() => {
    const w = /** @type {any} */ (window)
    if (w.__uiChecksGuard) w.__uiChecksGuard.on = false
    delete w.__uiChecksWatched
    if (w.__uiChecksStop) {
      for (const name of ["click", "submit", "pointerdown", "pointerup", "mousedown", "mouseup", "auxclick", "dblclick"]) window.removeEventListener(name, w.__uiChecksStop, true)
      delete w.__uiChecksStop
    }
    document.querySelectorAll("[data-ui-checks-state]").forEach((n) => n.removeAttribute("data-ui-checks-state"))
    const active = /** @type {HTMLElement | null} */ (document.activeElement)
    active?.blur()
  })
}

/**
 * checkInteractionStates on the page, or on the dialog `dialog` of those the check found closed, already open.
 * @param {LimitedPage} page
 * @param {{ exempt: string, limit: number, dialog: number | null }} options
 * @returns {Promise<{ count: number, asked: number, more: boolean, problems: string[] }>} `asked`: how many had to change
 */
async function pressControls(page, { exempt, limit, dialog }) {
  let asked = 0
  /** @type {string[]} */
  const out = []
  const total = await page.evaluate(
    (/** @type {{ maxControls: number, dialog: number | null }} */ { maxControls, dialog }) => {
      const SELECTOR = 'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="option"]'
      document.querySelectorAll("[data-ui-checks-state]").forEach((n) => n.removeAttribute("data-ui-checks-state"))
      const root = /** @type {Document | HTMLDialogElement} */ (dialog === null ? document : /** @type {any} */ (window).__uiChecksOpened.dialogs[dialog])
      const seen = [...root.querySelectorAll(SELECTOR)].filter((el) => {
        const r = el.getBoundingClientRect()
        const s = getComputedStyle(el)
        return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && !el.closest("[inert]") && !el.matches('input[type="hidden"]')
      })
      seen.slice(0, maxControls).forEach((el, i) => el.setAttribute("data-ui-checks-state", String(i)))
      // Cancel every click while the check presses things.
      const stop = (/** @type {Event} */ e) => { e.preventDefault(); e.stopImmediatePropagation() }
      const w = /** @type {any} */ (window)
      // guardInteractions put its listeners in before the page's own scripts ran, so they come first.
      if (w.__uiChecksGuard) w.__uiChecksGuard.on = true
      else {
        w.__uiChecksStop = stop
        for (const name of ["click", "submit", "pointerdown", "pointerup", "mousedown", "mouseup", "auxclick", "dblclick"]) window.addEventListener(name, stop, true)
      }
      /** Whether a shadow root or a frame's document holds a control, or a frame that cannot be read, at any depth. */
      const holds = (/** @type {Document | ShadowRoot} */ inside) => {
        /** @type {(n: Element) => boolean} */
        const deeper = (n) => (n.shadowRoot ? holds(n.shadowRoot) : n.tagName === "IFRAME" && n.getClientRects().length > 0 && frameHolds(n))
        return Boolean(inside.querySelector(SELECTOR)) || [...inside.querySelectorAll("*")].some(deeper)
      }
      const frameHolds = (/** @type {Element} */ frame) => {
        const inner = /** @type {HTMLIFrameElement} */ (frame).contentDocument
        return !inner || holds(inner)
      }
      // Controls this check cannot mark or measure: say so rather than pass without them.
      const unseen = [...root.querySelectorAll("*")].flatMap((n) => {
        const name = n.tagName.toLowerCase() + (n.id ? `#${n.id}` : "")
        if (n.shadowRoot && holds(n.shadowRoot)) return [`the controls in the shadow root of ${name} were not checked`]
        if (n.tagName !== "IFRAME" || n.getClientRects().length === 0) return []
        return frameHolds(n) ? [`the controls in the frame ${name} were not checked`] : []
      })
      const names = seen.slice(0, maxControls).map((el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} "${(el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 30)}"`)
      return { count: names.length, more: seen.length > maxControls, unseen, names }
    },
    { maxControls: limit, dialog },
  ).catch((/** @type {unknown} */ error) => undoAfter(error, () => forgetPresses(page)))
  out.push(...total.unseen)
  /**
   * The look of a control and what may show its state. `start` picks the elements to watch (the control at
   * rest) and later snapshots read those same elements, by identity, so a handler that adds or removes a
   * node cannot shift the comparison onto another one. Descendants added since come last, as `added`.
   */
  const snapshot = (/** @type {number} */ index, start = false) =>
    page.evaluate((/** @type {{ i: number, start: boolean }} */ { i, start }) => {
      const w = /** @type {any} */ (window)
      const el = document.querySelector(`[data-ui-checks-state="${i}"]`)
      if (!el) return null
      document.getAnimations().forEach((a) => { try { a.finish() } catch { /* endless */ } })
      // The control, its descendants (a hover on an icon inside it is a change to the control), its parent, next sibling and slot.
      if (start) w.__uiChecksWatched = [...new Set([el, ...el.querySelectorAll("*"), el.parentElement, el.nextElementSibling, el.closest("[data-slot]")].filter((n) => n))]
      const watched = /** @type {Element[]} */ (w.__uiChecksWatched)
      /** What a node paints, or null when it paints nothing. A colour nothing is drawn in is null. */
      const look = (/** @type {Element} */ node) => {
        const s = getComputedStyle(node)
        const box = node.getBoundingClientRect()
        // An icon's shape. Its box leaves the stroke out, so a straight line (a menu, a minus) has no width or height.
        const shape = node instanceof SVGGeometryElement || node instanceof SVGTextContentElement || node instanceof SVGUseElement
        const line = shape && s.stroke !== "none" && parseFloat(s.strokeWidth) > 0 && box.width + box.height > 1
        if (!node.isConnected || (!line && (box.width === 0 || box.height === 0)) || (box.width <= 1 && box.height <= 1) || s.visibility !== "visible") return null
        let opacity = 1
        for (let n = /** @type {Element | null} */ (node); n; n = n.parentElement) opacity *= parseFloat(getComputedStyle(n).opacity)
        if (opacity === 0) return null
        // Inside an <svg>, CSS boxes, backgrounds and text colour paint nothing: only fill and stroke do.
        const css = !(node instanceof SVGElement) || node instanceof SVGSVGElement
        // A straight line encloses nothing, so its fill is never seen. Only what is plainly one line: a <line>, a
        // polyline of two points, a path of one move and one line (four numbers, and no letter but M, L and Z). Anything
        // else counts its fill. The path is the painted one: CSS `d` can replace the attribute.
        const d = node instanceof SVGPathElement ? (/^path\("(.*)"\)$/.exec(s.getPropertyValue("d"))?.[1] ?? node.getAttribute("d") ?? "") : ""
        const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi
        const flat =
          box.width === 0 || box.height === 0 || node instanceof SVGLineElement ||
          ((node instanceof SVGPolylineElement || node instanceof SVGPolygonElement) && node.points.numberOfItems <= 2) ||
          (d.match(NUMBER)?.length === 4 && /^ml?z?$/i.test(d.replace(NUMBER, "").replace(/[\s,]/g, "")))
        const sides = ["Top", "Right", "Bottom", "Left"].map((side) => {
          const width = /** @type {any} */ (s)[`border${side}Width`]
          const drawn = css && /** @type {any} */ (s)[`border${side}Style`] !== "none" && parseFloat(width) > 0
          return { width: drawn ? width : "0px", colour: drawn ? /** @type {any} */ (s)[`border${side}Color`] : null }
        })
        const outlined = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0
        const decorated = s.textDecorationLine !== "none"
        // `color` is inherited by everything; it is painted only where there are words to paint.
        const words = css && ([...node.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) || node.matches('select, textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="hidden"], [type="image"])'))
        // What `::before` and `::after` draw: their words and their fill.
        const pseudos = ["::before", "::after"].map((name) => {
          const p = getComputedStyle(node, name)
          const drawn = css && p.content !== "none" && p.content !== "normal"
          return { text: drawn && !/^(?:""|'')$/.test(p.content) ? p.color : null, fill: drawn ? p.backgroundColor : null, content: drawn ? p.content : "" }
        })
        // A `currentColor` shape changes its computed fill or stroke with `color`, a fixed one does not.
        const paint = (/** @type {string} */ value) => (shape && /^(?:#|[a-z]+\()/.test(value) && !value.startsWith("url(") ? value : null)
        return {
          colours: [words ? s.color : null, ...pseudos.flatMap((p) => [p.text, p.fill]), flat ? null : paint(s.fill), parseFloat(s.strokeWidth) > 0 ? paint(s.stroke) : null, css ? s.backgroundColor : null, ...sides.map((side) => side.colour), outlined ? s.outlineColor : null, decorated ? s.textDecorationColor : null],
          other: [css ? s.backgroundImage + s.boxShadow : "", outlined ? s.outlineStyle + s.outlineWidth : "none", ...sides.map((side) => side.width), s.transform, s.scale, s.translate, s.rotate, s.textDecorationLine, s.opacity, s.filter, ...pseudos.map((p) => p.content), shape ? [flat ? "" : s.fill, s.stroke].map((v) => (paint(v) ? "colour" : v)).join() + s.strokeWidth : ""].join("|"),
        }
      }
      return {
        watched: watched.map((node) => ({ gone: !node.isConnected, look: look(node) })),
        added: [...el.querySelectorAll("*")].filter((n) => !watched.includes(n)).map(look),
      }
    }, { i: index, start })
  /** True when two snapshots differ visibly. Runs here: colours were already computed by the browser, so compare their numbers. */
  const differs = async (/** @type {any} */ a, /** @type {any} */ b) =>
    page.evaluate(
      (/** @type {{ a: any, b: any }} */ { a, b }) => {
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = 1
        const ctx = canvas.getContext("2d", { willReadFrequently: true })
        /** @type {(c: string) => number[] | null} */
        const rgba = (c) => {
          if (!ctx) return null
          ctx.fillStyle = "#123456"
          ctx.fillStyle = c
          if (ctx.fillStyle === "#123456" && c.replace(/\s/g, "").toLowerCase() !== "#123456") return null
          ctx.clearRect(0, 0, 1, 1)
          ctx.fillRect(0, 0, 1, 1)
          const d = ctx.getImageData(0, 0, 1, 1).data
          return [d[0], d[1], d[2], d[3]]
        }
        // Fails closed: a colour the canvas cannot read is "unverifiable", never a pass and never a change.
        let unverifiable = false
        const changed = (/** @type {any} */ was, /** @type {any} */ is) => {
          if (was.other !== is.other) return true
          for (let k = 0; k < was.colours.length; k++) {
            const x = was.colours[k]
            const y = is.colours[k]
            // Nothing is drawn in a null colour. Where one side draws and the other does not, `other` differs.
            if (x === y || x === null || y === null) continue
            const px = rgba(x)
            const py = rgba(y)
            if (!px || !py) {
              unverifiable = true
              continue
            }
            if (Math.max(Math.abs(px[0] - py[0]), Math.abs(px[1] - py[1]), Math.abs(px[2] - py[2]), Math.abs(px[3] - py[3])) >= 8) return true
          }
          return false
        }
        // Nodes taken out and nodes put in since: a handler that re-renders the same look swaps one for the other.
        const out = a.added.filter(Boolean)
        const put = b.added.filter(Boolean)
        for (let n = 0; n < a.watched.length; n++) {
          const was = a.watched[n]
          const is = b.watched[n]
          if (is.gone !== was.gone) {
            if (was.look) out.push(was.look)
            if (is.look) put.push(is.look)
          } else if (!was.look !== !is.look) return "changed"
          else if (was.look && changed(was.look, is.look)) return "changed"
        }
        if (out.length !== put.length) return "changed"
        for (let n = 0; n < out.length; n++) if (changed(out[n], put[n])) return "changed"
        return unverifiable ? "unverifiable" : "same"
      },
      { a, b },
    )
  try {
    for (let i = 0; i < total.count; i++) {
      const info = await page.evaluate(
        async (/** @type {{ i: number, exempt: string }} */ { i, exempt }) => {
          const el = /** @type {HTMLElement | null} */ (document.querySelector(`[data-ui-checks-state="${i}"]`))
          if (!el) return null
          const name = (() => {
            const parts = []
            for (let n = /** @type {Element | null} */ (el); n && n !== document.body && parts.length < 3; n = n.parentElement) {
              parts.push(n.tagName.toLowerCase() + (n.id ? `#${n.id}` : ""))
            }
            const text = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 30)
            return `${parts.reverse().join(">")}${text ? ` "${text}"` : ""}`
          })()
          const disabled = el.matches(":disabled") || el.getAttribute("aria-disabled") === "true"
          if (disabled) {
            const s = getComputedStyle(el)
            // Opacity does not inherit, so a faded ancestor (a disabled fieldset) fades the control too: multiply up the tree.
            let effective = 1
            for (let n = /** @type {Element | null} */ (el); n; n = n.parentElement) effective *= parseFloat(getComputedStyle(n).opacity)
            return { name, disabled: true, cursor: s.cursor, opacity: effective, pointerEvents: s.pointerEvents, native: el.matches(":disabled") }
          }
          if (el.closest("details:not([open])") && !el.matches("summary")) return { name, hidden: true }
          // Instant, so a smooth-scrolling page is already where it will stay; then wait for layout to settle.
          el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" })
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(undefined))))
          const r = el.getBoundingClientRect()
          const x = Math.round(r.left + r.width / 2)
          const y = Math.round(r.top + r.height / 2)
          const hit = document.elementFromPoint(x, y)
          const covered = !hit || !(hit === el || el.contains(hit) || hit.contains(el))
          // A resting point for the mouse that is off the control, its parent and its slot, and off every control.
          // The body, html and an open dialog (its backdrop) contain every point, so they never count as the control's own box.
          const near = [el, el.parentElement, el.closest("[data-slot]")].filter((n) => n && n !== document.body && n !== document.documentElement && !n.matches("dialog"))
          const INTERACTIVE = 'a[href], button, input, select, textarea, summary, label, [role], [tabindex]'
          /** @type {{ x: number, y: number } | null} */
          let rest = null
          search: for (const fy of [0.02, 0.5, 0.98, 0.25, 0.75]) {
            for (const fx of [0.02, 0.5, 0.98, 0.25, 0.75]) {
              const px = Math.round((innerWidth - 1) * fx)
              const py = Math.round((innerHeight - 1) * fy)
              const at = document.elementFromPoint(px, py)
              if (at && !at.closest(INTERACTIVE) && !near.some((n) => n?.contains(at))) {
                rest = { x: px, y: py }
                break search
              }
            }
          }
          return { name, x, y, rest, covered, coveredBy: covered ? hit?.tagName.toLowerCase() : null, exempt: el.matches(exempt) }
        },
        { i, exempt },
      )
      if (!info) {
        out.push(`${total.names[i]}: the control was removed before its turn, so its states were not measured`)
        continue
      }
      if (info.hidden) continue
      if (info.disabled) {
        const cue = Number(info.opacity) < 1 || info.cursor === "not-allowed" || info.pointerEvents === "none"
        if (info.cursor === "pointer" && info.pointerEvents !== "none") out.push(`${info.name}: a disabled control shows the pointer cursor`)
        if (!cue) out.push(`${info.name}: a disabled control is not marked inactive (no fade, not-allowed cursor or pointer-events: none)`)
        const trapped = await page.evaluate((/** @type {number} */ i) => {
          const el = /** @type {HTMLElement | null} */ (document.querySelector(`[data-ui-checks-state="${i}"]`))
          if (!el) return null
          el.focus()
          return document.activeElement === el
        }, i)
        if (trapped && info.native) out.push(`${info.name}: a natively disabled control can take focus`)
        else if (trapped) {
          await page.press("Tab")
          const stuck = await page.evaluate((/** @type {number} */ i) => document.activeElement === document.querySelector(`[data-ui-checks-state="${i}"]`), i)
          await page.press("Shift+Tab")
          // Put focus back on the control, so what follows starts from a known state, then clear it.
          await page.evaluate((/** @type {number} */ i) => {
            const el = /** @type {HTMLElement | null} */ (document.querySelector(`[data-ui-checks-state="${i}"]`))
            if (el && document.activeElement !== el) el.focus()
          }, i)
          if (stuck) out.push(`${info.name}: focus is trapped on a disabled control (Tab does not leave it)`)
        }
        await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur())
        continue
      }
      if (info.exempt) continue
      asked++
      if (!info.rest) {
        out.push(`${info.name}: no clear point to rest the mouse (every candidate is covered), so hover and press were not measured`)
        continue
      }
      if (info.covered) {
        out.push(`${info.name}: could not be hovered, covered by ${info.coveredBy ?? "nothing"} at its centre`)
        continue
      }
      // Start from a clean state: no focus anywhere, the mouse resting off every control.
      await page.evaluate(() => {
        const active = /** @type {HTMLElement | null} */ (document.activeElement)
        active?.blur()
      })
      await page.mouse.move(info.rest.x, info.rest.y)
      const rest = await snapshot(i, true)
      await page.mouse.move(info.x, info.y)
      const hovered = await snapshot(i)
      // Hovering can put something else under the pointer, a frame included, where a press is not cancelled.
      const over = await page.evaluate((/** @type {{ i: number, x: number, y: number }} */ { i, x, y }) => {
        const el = document.querySelector(`[data-ui-checks-state="${i}"]`)
        const hit = document.elementFromPoint(x, y)
        // The same point inside open shadow roots, only to find a frame there.
        let deepest = hit
        for (let inner = hit?.shadowRoot?.elementFromPoint(x, y); inner && inner !== deepest; inner = inner.shadowRoot?.elementFromPoint(x, y)) deepest = inner
        if (!el) return ""
        // A frame takes the press itself, wherever it is: inside the control too.
        if (deepest?.matches("iframe, object, embed")) return deepest.tagName.toLowerCase()
        return hit === el || el.contains(hit) || hit?.contains(el) ? null : (hit?.tagName.toLowerCase() ?? "nothing")
      }, { i, x: info.x, y: info.y })
      if (over !== null) {
        await page.mouse.move(info.rest.x, info.rest.y)
        out.push(over ? `${info.name}: hovering it puts ${over} under the pointer, so it was not pressed` : `${info.name}: the control was removed or replaced while it was hovered, so it was not pressed`)
        continue
      }
      let pressed = null
      try {
        await page.mouse.down()
        pressed = await snapshot(i)
      } catch (error) {
        await undoAfter(error, () => page.mouse.up())
      }
      await putBack(() => page.mouse.up())
      await page.mouse.move(info.rest.x, info.rest.y)
      if (!rest || !hovered || !pressed) {
        out.push(`${info.name}: the control was removed or replaced while it was hovered or pressed, so its states were not measured`)
        continue
      }
      const hover = await differs(rest, hovered)
      const press = await differs(hovered, pressed)
      if (hover === "unverifiable" || press === "unverifiable") out.push(`${info.name}: a colour could not be read, so its hover or press change is unverifiable`)
      else {
        if (hover === "same") out.push(`${info.name}: no visible change on hover`)
        if (press === "same") out.push(`${info.name}: no visible change on press`)
      }
    }
  } catch (error) {
    await undoAfter(error, () => forgetPresses(page))
  }
  await putBack(() => forgetPresses(page))
  return { count: total.count, asked, more: total.more, problems: out }
}

/**
 * Playwright tests for every route a product lists, at every width: the layout invariants and axe.
 * Routes are relative, so the Playwright config sets `use.baseURL`. In a product's e2e folder:
 *
 *   import { expect, test } from "@playwright/test"
 *   import { defineUiChecks } from "@tanksterai/css/ui-checks"
 *   defineUiChecks(test, expect, { routes: ["/", "/pricing", "/settings?tab=billing"] })
 *
 * @param {UiTest} test Playwright's `test`
 * @param {UiExpect} expect Playwright's `expect`
 * @param {{ routes: readonly string[], widths?: readonly number[], height?: number, layout?: Parameters<typeof layoutProblems>[0], axe?: false | { tags?: readonly string[], disable?: string[] }, focus?: boolean | { maxStops?: number }, states?: boolean | { hoverExempt?: string[], maxControls?: number } }} config
 */
export function defineUiChecks(test, expect, config) {
  if (!config?.routes?.length) throw new Error("defineUiChecks needs at least one route")
  const widths = config.widths ?? UI_CHECK_WIDTHS
  for (const width of widths) {
    test.describe(`at ${width} px`, () => {
      test.use({ viewport: { width, height: config.height ?? 900 } })
      for (const route of config.routes) {
        test(`${route} keeps its layout`, async ({ page }) => {
          await page.goto(route)
          expect(await checkLayout(page, config.layout)).toEqual([])
        })
        if (config.focus) {
          test(`${route} shows a focus indicator at every Tab stop`, async ({ page }) => {
            await page.goto(route)
            expect(await checkFocusIndicators(/** @type {UiKeyboardPage} */ (page), typeof config.focus === "object" ? config.focus : {})).toEqual([])
          })
        }
        if (config.states) {
          test(`${route} changes on hover and press and handles disabled controls`, async ({ page }) => {
            await guardInteractions(/** @type {any} */ (page))
            await page.goto(route)
            expect(await checkInteractionStates(/** @type {UiMousePage} */ (page), typeof config.states === "object" ? config.states : {})).toEqual([])
          })
        }
        if (config.axe !== false) {
          test(`${route} has no WCAG 2.2 AA violations`, async ({ page }) => {
            await page.goto(route)
            expect(await checkAccessibility(page, config.axe || {})).toEqual([])
          })
        }
      }
    })
  }
}
