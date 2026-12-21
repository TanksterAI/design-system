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
/** @typedef {{ keyboard: { press: (key: string) => Promise<void> }, mouse: { move: (x: number, y: number) => Promise<void>, down: () => Promise<void>, up: () => Promise<void> }, evaluate: (fn: any, arg?: any) => Promise<any>, goto: (url: string) => Promise<unknown>, viewportSize: () => { width: number, height: number } | null, setViewportSize: (size: { width: number, height: number }) => Promise<void> }} UiPage */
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

/**
 * Presses Tab through the page, as a keyboard user does, and reports each stop that shows no focus
 * indicator, or one so faint that it cannot reach the 3:1 of WCAG 2.2 SC 1.4.11 (an outline or ring
 * painted at under 85% opacity). Each candidate (the control, a parent, a following sibling such as a
 * styled label, the nearest `data-slot`) is compared before and after focus, so a permanent ring or
 * shadow never counts: only an outline or shadow ring that focus adds, or a border whose colour changes
 * on focus to an opaque value (a field whose border turns to the ring colour). It measures what the
 * browser paints, not a token: a ring drawn from a role that passes contrast at 40% opacity still fails
 * here. A colour it cannot parse fails ("unparsed"). It cannot measure the backdrop behind glass, so
 * contrast against the surface stays with the token contract. To compare, it blurs and refocuses each
 * stop once, so focus and blur handlers run. Stops are told apart by their position in the document;
 * the walk ends when Tab leaves the page or comes back to a stop it has seen, and says so when it stops
 * at `maxStops` (default 60, a positive integer) with stops left unchecked.
 * @param {UiPage} page
 * @param {{ maxStops?: number }} [options]
 * @returns {Promise<string[]>}
 */
export async function checkFocusIndicators(page, options = {}) {
  const maxStops = options.maxStops ?? 60
  if (!Number.isInteger(maxStops) || maxStops < 1) throw new RangeError(`checkFocusIndicators: maxStops must be a positive integer, got ${maxStops}`)
  const out = []
  await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur())
  const seen = new Set()
  let ended = false
  for (let i = 0; i < maxStops; i++) {
    await page.keyboard.press("Tab")
    const verdict = await page.evaluate(() => {
      const el = /** @type {HTMLElement | null} */ (document.activeElement)
      if (!el || el === document.body) return { done: true }
      const settle = () => document.getAnimations().forEach((a) => { try { a.finish() } catch { /* endless */ } })
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 1
      const ctx = canvas.getContext("2d", { willReadFrequently: true })
      const MARK = "#123456"
      /** The colour's alpha, or null when the browser cannot parse it. */
      const alpha = (/** @type {string} */ colour) => {
        if (!ctx) return null
        ctx.fillStyle = MARK
        ctx.fillStyle = colour
        if (ctx.fillStyle === MARK && colour.replace(/\s/g, "").toLowerCase() !== MARK) return null
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillRect(0, 0, 1, 1)
        return ctx.getImageData(0, 0, 1, 1).data[3] / 255
      }
      /** The colour as an opaque RGB triple over the surface, or null when the browser cannot parse it. */
      const composite = (/** @type {string} */ colour) => {
        if (!ctx) return null
        ctx.fillStyle = MARK
        ctx.fillStyle = colour
        if (ctx.fillStyle === MARK && colour.replace(/\s/g, "").toLowerCase() !== MARK) return null
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b, al] = ctx.getImageData(0, 0, 1, 1).data
        const t = al / 255
        return [r * t + surface[0] * (1 - t), g * t + surface[1] * (1 - t), b * t + surface[2] * (1 - t)]
      }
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
      /** @type {number[]} */
      let surface = [255, 255, 255]
      /** @param {Element} node */
      const read = (node) => {
        const s = getComputedStyle(node)
        /** @type {{ sig: string, colour: string }[]} */
        const layers = []
        if (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) layers.push({ sig: `outline|${s.outlineWidth}|${s.outlineStyle}|${s.outlineColor}`, colour: s.outlineColor })
        if (s.boxShadow !== "none") {
          for (const part of s.boxShadow.split(/,(?![^(]*\))/)) {
            const spread = part.match(/(-?[\d.]+)px/g)?.map((v) => parseFloat(v)) ?? []
            const colour = part.match(/(?:rgba?|color|oklab|oklch|lab|lch|hsla?)\([^)]*\)/)?.[0]
            if (spread.length >= 4 && spread[3] > 0 && colour) layers.push({ sig: `shadow|${part.trim()}`, colour })
          }
        }
        const sides = ["Top", "Right", "Bottom", "Left"].map((side) => ({
          colour: /** @type {any} */ (s)[`border${side}Color`],
          drawn: /** @type {any} */ (s)[`border${side}Style`] !== "none" && parseFloat(/** @type {any} */ (s)[`border${side}Width`]) > 0,
        }))
        return { layers, sides }
      }
      /** @param {Element} node */
      const path = (node) => {
        const parts = []
        for (let n = /** @type {Element | null} */ (node); n && n !== document.documentElement; n = n.parentElement) {
          const same = n.parentElement ? [...n.parentElement.children].filter((c) => c.tagName === n.tagName) : [n]
          parts.push(`${n.tagName.toLowerCase()}${same.length > 1 ? `:nth-of-type(${same.indexOf(n) + 1})` : ""}`)
        }
        return parts.reverse().join(">")
      }
      // The surface a border sits on: the nearest background that paints, over white.
      for (let n = /** @type {Element | null} */ (el); n; n = n.parentElement) {
        const bg = getComputedStyle(n).backgroundColor
        const c = ctx ? (() => { ctx.fillStyle = MARK; ctx.fillStyle = bg; if (ctx.fillStyle === MARK && bg.replace(/\s/g, "").toLowerCase() !== MARK) return null; ctx.clearRect(0, 0, 1, 1); ctx.fillRect(0, 0, 1, 1); return ctx.getImageData(0, 0, 1, 1).data })() : null
        if (c && c[3] > 0) {
          const t = c[3] / 255
          surface = [c[0] * t + 255 * (1 - t), c[1] * t + 255 * (1 - t), c[2] * t + 255 * (1 - t)]
          break
        }
      }
      const nodes = [...new Set([el, el.parentElement, el.nextElementSibling, ...(el.nextElementSibling?.querySelectorAll("*") ?? []), el.closest("[data-slot]")].filter((n) => n))].map((n) => /** @type {Element} */ (n))
      settle()
      const focused = nodes.map(read)
      el.blur()
      settle()
      const unfocused = nodes.map(read)
      el.focus()
      settle()
      let strength = 0
      let unparsed = false
      /** @type {number | null} */
      let weak = null
      nodes.forEach((_, k) => {
        const before = new Set(unfocused[k].layers.map((l) => l.sig))
        for (const layer of focused[k].layers) {
          if (before.has(layer.sig)) continue
          const a = alpha(layer.colour)
          if (a === null) unparsed = true
          else strength = Math.max(strength, a)
        }
        focused[k].sides.forEach((side, j) => {
          if (!side.drawn || side.colour === unfocused[k].sides[j].colour) return
          const a = alpha(side.colour)
          if (a === null) {
            unparsed = true
            return
          }
          // A border colour counts only if it reaches 3:1 against its unfocused state and the surface
          // (WCAG 1.4.11: a state indicator needs contrast against the adjacent colours). A barely
          // different border is reported as weak, with the ratio.
          const now = composite(side.colour)
          const was = composite(unfocused[k].sides[j].colour)
          if (now === null || was === null) {
            unparsed = true
            return
          }
          const ratio = Math.min(contrast(now, was), contrast(now, surface))
          if (ratio < 3) {
            weak = weak === null ? ratio : Math.min(weak, ratio)
            return
          }
          strength = Math.max(strength, a)
        })
      })
      const slot = el.closest("[data-slot]")?.getAttribute("data-slot") ?? ""
      const name = `${el.tagName.toLowerCase()}${slot ? `[data-slot=${slot}]` : ""}${el.id ? `#${el.id}` : ""}`
      return { done: false, strength, unparsed, weak, name, key: path(el) }
    })
    if (verdict.done) {
      ended = true
      break
    }
    if (seen.has(verdict.key)) {
      ended = true
      break
    }
    seen.add(verdict.key)
    if (verdict.strength >= 0.85) continue
    if (verdict.unparsed) out.push(`focus indicator on ${verdict.name} has a colour the check cannot parse (unparsed)`)
    else if (verdict.weak !== null && verdict.strength < 0.85) out.push(`focus border on ${verdict.name} changes to a colour only ${verdict.weak.toFixed(2)}:1 from its unfocused state and surface: too weak for 3:1 (SC 1.4.11)`)
    else if (verdict.strength === 0) out.push(`no visible focus indicator on ${verdict.name}`)
    else out.push(`focus indicator on ${verdict.name} is painted at ${Math.round(verdict.strength * 100)}% opacity: too faint for 3:1 (SC 1.4.11)`)
  }
  if (seen.size === 0) out.push("no focusable control was reached by Tab: nothing was checked, so the page cannot pass")
  if (!ended) out.push(`focus check stopped after ${maxStops} Tab stops with more left unchecked: raise maxStops`)
  return [...new Set(out)]
}

/**
 * Controls whose hover and press need no visible change of their own. Text-entry fields and textarea show
 * the I-beam cursor and their focus ring as their interaction, so they are exempt. Range and colour inputs
 * change their value on press, which is not a look, so they are exempt. Hidden inputs are not controls.
 * Anything a product marks with `data-hover-exempt` is exempt too. A product may add selectors through the
 * `hoverExempt` option; the list is never shortened. Everything else that is interactive must change, a
 * native select included.
 */
export const HOVER_EXEMPT = [
  'input:not([type]), input[type="text"], input[type="email"], input[type="password"], input[type="search"], input[type="tel"], input[type="url"], input[type="number"], input[type="date"], input[type="datetime-local"], input[type="month"], input[type="time"], input[type="week"]',
  'input[type="hidden"]',
  "textarea",
  'input[type="range"], input[type="color"]',
  "[data-hover-exempt]",
]

/**
 * Moves the mouse over each interactive control and presses it, and reports the ones whose look does not
 * change: hovering must change colour, background, border, shadow, outline, text decoration, opacity or
 * transform; pressing (mouse down) must change it again from the hovered look. A colour counts as changed
 * from 8/255 per channel; other values compare as written. The control, its parent, its next sibling (a
 * styled label) and its nearest `data-slot` are all measured, so a control styled by its wrapper counts.
 * Disabled controls (`disabled` or `aria-disabled="true"`) are not hovered; they must be marked inactive
 * (a faded look, `cursor: not-allowed` or `pointer-events: none`), must not show the pointer cursor, and
 * must not trap focus: a native disabled control is never focusable, and an `aria-disabled` one that can
 * be focused must let Tab move on. Controls in `HOVER_EXEMPT` (and `hoverExempt`) skip hover and press.
 * Clicks, submits and pointer and mouse down, up and double-click events are cancelled while it runs, so nothing is submitted, followed or toggled by a handler; it does use a real mouse, so
 * `:hover` and `:active` apply, and a control covered by another element at its centre is reported.
 * Stops at `maxControls` (default 200, a positive integer) and says so.
 * @param {UiPage} page
 * @param {{ hoverExempt?: string[], maxControls?: number }} [options]
 * @returns {Promise<string[]>}
 */
export async function checkInteractionStates(page, options = {}) {
  const maxControls = options.maxControls ?? 200
  if (!Number.isInteger(maxControls) || maxControls < 1) throw new RangeError(`checkInteractionStates: maxControls must be a positive integer, got ${maxControls}`)
  const exempt = [...HOVER_EXEMPT, ...(options.hoverExempt ?? [])].join(",")
  const out = []
  const total = await page.evaluate(
    (/** @type {{ maxControls: number }} */ { maxControls }) => {
      const SELECTOR = 'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="option"], [tabindex]:not([tabindex^="-"])'
      document.querySelectorAll("[data-ui-checks-state]").forEach((n) => n.removeAttribute("data-ui-checks-state"))
      const seen = [...document.querySelectorAll(SELECTOR)].filter((el) => {
        const r = el.getBoundingClientRect()
        const s = getComputedStyle(el)
        return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && !el.closest("[inert]") && !el.matches('input[type="hidden"]')
      })
      seen.slice(0, maxControls).forEach((el, i) => el.setAttribute("data-ui-checks-state", String(i)))
      // Cancel every click while the check presses things.
      const stop = (/** @type {Event} */ e) => { e.preventDefault(); e.stopImmediatePropagation() }
      const EVENTS = ["click", "submit", "pointerdown", "pointerup", "mousedown", "mouseup", "auxclick", "dblclick"];
      /** @type {any} */ (window).__uiChecksStop = stop;
      for (const name of EVENTS) window.addEventListener(name, stop, true)
      return { count: Math.min(seen.length, maxControls), more: seen.length > maxControls }
    },
    { maxControls },
  )
  const snapshot = (/** @type {number} */ index) =>
    page.evaluate((/** @type {number} */ i) => {
      const el = document.querySelector(`[data-ui-checks-state="${i}"]`)
      if (!el) return null
      document.getAnimations().forEach((a) => { try { a.finish() } catch { /* endless */ } })
      // The control, its descendants (a hover on an icon inside it is a change to the control), its parent, next sibling and slot.
      const nodes = [...new Set([el, ...el.querySelectorAll("*"), el.parentElement, el.nextElementSibling, el.closest("[data-slot]")].filter((n) => n))].map((n) => /** @type {Element} */ (n))
      return nodes.map((node) => {
        const s = getComputedStyle(node)
        return {
          colours: [s.color, s.backgroundColor, s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor, s.outlineColor, s.textDecorationColor],
          other: [s.backgroundImage, s.boxShadow, s.outlineStyle + s.outlineWidth, s.borderTopWidth + s.borderRightWidth + s.borderBottomWidth + s.borderLeftWidth, s.transform, s.textDecorationLine, s.opacity, s.filter].join("|"),
        }
      })
    }, index)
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
        for (let n = 0; n < a.length; n++) {
          if (a[n].other !== b[n].other) return "changed"
          for (let k = 0; k < a[n].colours.length; k++) {
            const x = a[n].colours[k]
            const y = b[n].colours[k]
            if (x === y) continue
            const px = rgba(x)
            const py = rgba(y)
            if (!px || !py) {
              unverifiable = true
              continue
            }
            if (Math.max(Math.abs(px[0] - py[0]), Math.abs(px[1] - py[1]), Math.abs(px[2] - py[2]), Math.abs(px[3] - py[3])) >= 8) return "changed"
          }
        }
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
          // The body and html contain every point, so they never count as the control's own box.
          const near = [el, el.parentElement, el.closest("[data-slot]")].filter((n) => n && n !== document.body && n !== document.documentElement)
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
      if (!info || info.hidden) continue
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
          await page.keyboard.press("Tab")
          const stuck = await page.evaluate((/** @type {number} */ i) => document.activeElement === document.querySelector(`[data-ui-checks-state="${i}"]`), i)
          await page.keyboard.press("Shift+Tab")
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
      const rest = await snapshot(i)
      await page.mouse.move(info.x, info.y)
      const hovered = await snapshot(i)
      await page.mouse.down()
      const pressed = await snapshot(i)
      await page.mouse.up()
      await page.mouse.move(info.rest.x, info.rest.y)
      if (!rest || !hovered || !pressed) continue
      const hover = await differs(rest, hovered)
      const press = await differs(hovered, pressed)
      if (hover === "unverifiable" || press === "unverifiable") out.push(`${info.name}: a colour could not be read, so its hover or press change is unverifiable`)
      else {
        if (hover === "same") out.push(`${info.name}: no visible change on hover`)
        if (press === "same") out.push(`${info.name}: no visible change on press`)
      }
    }
  } finally {
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      if (w.__uiChecksStop) {
        for (const name of ["click", "submit", "pointerdown", "pointerup", "mousedown", "mouseup", "auxclick", "dblclick"]) window.removeEventListener(name, w.__uiChecksStop, true)
        delete w.__uiChecksStop
      }
      document.querySelectorAll("[data-ui-checks-state]").forEach((n) => n.removeAttribute("data-ui-checks-state"))
      const active = /** @type {HTMLElement | null} */ (document.activeElement)
      active?.blur()
    })
  }
  if (total.more) out.push(`stopped after ${maxControls} controls with more left unchecked; raise maxControls`)
  return out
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
            expect(await checkFocusIndicators(page, typeof config.focus === "object" ? config.focus : {})).toEqual([])
          })
        }
        if (config.states) {
          test(`${route} changes on hover and press and handles disabled controls`, async ({ page }) => {
            await page.goto(route)
            expect(await checkInteractionStates(page, typeof config.states === "object" ? config.states : {})).toEqual([])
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
