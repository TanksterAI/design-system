/**
 * The Ember spark: when a choice moves, a strike runs from the old option to the new one. Decoration
 * only: one aria-hidden SVG over the page that never takes the pointer or the focus, made when needed and
 * emptied after each run. Nothing is drawn under prefers-reduced-motion or in forced colours, and the page
 * works the same without it. Shapes are SVG attributes and the Web Animations API, so no style attribute
 * is ever written (the products' CSP forbids one).
 *
 * The lightning itself is not made here. `bolts` is the approved lightning's own shapes, a fixed library of
 * strikes as fractions of a run; this file only scales, places, rotates and fades them. Every other look (the streak, the after-images,
 * the flare, the sparks) is drawn from the CSS classes in theme.css.
 */

const SVG = "http://www.w3.org/2000/svg"

/** @typedef {{ x: number, y: number, w: number, h: number, r: number }} Box */

const make = (tag, attrs, parent) => {
  const el = document.createElementNS(SVG, tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  parent?.appendChild(el)
  return el
}
const pointsOf = (pts) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")
const centre = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })

/** An element's rectangle and corner radius, in viewport pixels. */
export const boxOf = (el) => {
  const r = el.getBoundingClientRect()
  const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.height / 2)
  return { x: r.left, y: r.top, w: r.width, h: r.height, r: radius }
}

/** A box read back from storage is used only if every field is a finite number. */
export const asBox = (v) => {
  if (!v || typeof v !== "object") return undefined
  return ["x", "y", "w", "h", "r"].every((k) => typeof v[k] === "number" && Number.isFinite(v[k])) ? v : undefined
}

/** Whether a library has the shape the player expects (a fixed file, but cheap to check). */
const valid = (lib) =>
  !!lib &&
  Array.isArray(lib.bolts) &&
  lib.bolts.length > 0 &&
  lib.bolts.every((b) => Array.isArray(b.main) && b.main.length > 1 && Array.isArray(b.forks))

/* What `listen` answers. Controls the strike crosses; rows and cells it runs along the foot of, so it does
   not cross their words. Ghost, link and destructive buttons stay quiet, and so does anything inside
   `[data-spark="off"]` or a `[data-spark-scope]` (which `watch` answers). */
const ACROSS =
  '[data-slot="button"]:not([data-variant="ghost"], [data-variant="link"], [data-variant^="destructive"]), [data-slot="site-nav-link"], [data-slot="site-menu-button"]'
const ROWS =
  '[data-slot="site-menu-link"], [data-slot="disclosure-trigger"], [data-slot="collapsible-trigger"], [data-slot="cell"], [data-slot="card"]:has(a[href])'
const NAV_LINKS = '[data-slot="site-nav-link"], [data-slot="site-menu-link"]'
const PAGE_KEY = "tankster-spark-page"
const CLOCK_KEY = "tankster-spark-at"

/** Marked quiet by its owner: itself, a region it is inside, or the control a label stands for. */
const quiet = (el) => !!el?.closest?.('[data-spark="off"]') || (el?.tagName === "LABEL" && quiet(el.control))
const shown = (el) => !!el && el.getClientRects().length > 0
const firstShown = (selector) => [...document.querySelectorAll(selector)].find(shown)
/** An open popover or dialog is in the top layer, above anything on the body: a strike over it is drawn inside it. */
const isOpen = (el) => !!el?.matches && (el.matches("dialog[open]") || (el.hasAttribute("popover") && el.matches(":popover-open")))
const hostFor = (el, opened) => {
  if (isOpen(opened)) return opened
  for (let e = el; e && e !== document.body; e = e.parentElement) if (isOpen(e)) return e
  return document.body
}
/** A page of this site, as `listen` records where a link goes and `arrive` recognises it. */
const pageOf = (url) => url.pathname.replace(/(.)\/$/, "$1") + url.search
/** Whether pressing `el` closes its popover or dialog `target`: read before the browser acts on the press. The
    keywords match in any case; a `popovertargetaction` that is missing or unknown toggles, as HTML has it. */
const closes = (el, target) => {
  const keyword = (name) => el.getAttribute(name)?.toLowerCase()
  if (el.getAttribute("popovertarget") !== null) {
    const action = keyword("popovertargetaction")
    return action === "hide" || (action !== "show" && isOpen(target))
  }
  const command = keyword("command")
  if (/^(hide-popover|close|request-close)$/.test(command ?? "")) return true
  return (command === undefined || command === "toggle-popover") && isOpen(target)
}
/** The address a click leaves this page for, on this site, in this tab; otherwise undefined. */
const leavesFor = (event, target) => {
  const a = target.closest("a[href]")
  if (!a || event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return
  const to = new URL(a.href, location.href)
  if (to.origin !== location.origin) return
  if (to.hash && to.pathname === location.pathname && to.search === location.search) return
  return to
}

/**
 * @param {{
 *   bolts: { bolts: { main: number[][], forks: { at: number, points: number[][] }[] }[] },
 *   enabled?: () => boolean,
 *   announce?: (moment: { kind: string, drawn: boolean }) => void,
 *   minGap?: number,
 * }} options `bolts` is the library from "@tanksterai/css/spark/bolts.json". `enabled` says whether this
 * visit sees the spark (default: always); `announce` is told of every moment, drawn or not, so a product
 * can count them; `minGap` is the least time in ms between two drawn strikes (default 1200).
 */
export function createSpark({ bolts: library, enabled = () => true, announce = () => {}, minGap: gap }) {
  // The queries are made once; each call reads their live `.matches`. A missing matchMedia counts as "no preference".
  const query = (q) => (typeof matchMedia === "function" ? matchMedia(q) : undefined)
  const reduced = query("(prefers-reduced-motion: reduce)")
  const forced = query("(forced-colors: active)")
  const still = () => !!reduced?.matches || !!forced?.matches
  const lib = valid(library) ? library.bolts : []
  const overlays = new WeakMap()
  let runId = 0
  let next = 0

  const layer = (host = document.body) => {
    let overlay = overlays.get(host)
    if (!overlay || !overlay.isConnected) {
      overlay = make("svg", { "data-slot": "spark-overlay", "aria-hidden": "true", focusable: "false" })
      host.appendChild(overlay)
      overlays.set(host, overlay)
    }
    // Shapes are placed in viewport pixels. Inside a popover or dialog that moves its own fixed children,
    // the view box starts where the overlay landed.
    const at = host === document.body ? undefined : overlay.getBoundingClientRect?.()
    overlay.setAttribute("viewBox", `${at?.left ?? 0} ${at?.top ?? 0} ${innerWidth} ${innerHeight}`)
    overlay.setAttribute("width", String(innerWidth))
    overlay.setAttribute("height", String(innerHeight))
    return overlay
  }

  /** The next strike from the library, laid along a to b. `spread` caps how far it wanders across the run. */
  const strike = (g, a, b, spread) => {
    while (g.firstChild) g.firstChild.remove()
    const bolt = lib[next++ % lib.length]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    // Along the run (ux, uy) and across it (-uy, ux); fractions of the run become pixels.
    const ux = dx / len
    const uy = dy / len
    const widest = Math.max(...bolt.main.map(([, y]) => Math.abs(y))) * len || 1
    const across = Math.min(1, spread / widest)
    const place = (pts) =>
      pts.map(([fx, fy]) => [a.x + ux * fx * len - uy * fy * len * across, a.y + uy * fx * len + ux * fy * len * across])
    const main = place(bolt.main)
    make("polyline", { points: pointsOf(main), class: "spark-glow" }, g)
    make("polyline", { points: pointsOf(main), class: "spark-core" }, g)
    for (const fork of bolt.forks) make("polyline", { points: pointsOf(place(fork.points)), class: "spark-branch" }, g)
  }

  /** A short jagged arc along part of a box's edge. */
  const perimeterArc = (g, box) => {
    while (g.firstChild) g.firstChild.remove()
    const edge = (t) => {
      const per = 2 * (box.w + box.h)
      let d = (t % 1) * per
      if (d < box.w) return { x: box.x + d, y: box.y }
      d -= box.w
      if (d < box.h) return { x: box.x + box.w, y: box.y + d }
      d -= box.h
      if (d < box.w) return { x: box.x + box.w - d, y: box.y + box.h }
      d -= box.w
      return { x: box.x, y: box.y + box.h - d }
    }
    for (let i = 0; i < 2; i++) {
      const t0 = Math.random()
      const seg = []
      for (let k = 0; k <= 6; k++) {
        const p = edge(t0 + k * 0.025)
        seg.push([p.x + (Math.random() - 0.5) * 6, p.y + (Math.random() - 0.5) * 6])
      }
      make("polyline", { points: pointsOf(seg), class: "spark-glow" }, g)
      make("polyline", { points: pointsOf(seg), class: "spark-core" }, g)
    }
  }

  const draw = (from, to, scale, host) => {
    const svg = layer(host)
    const id = `spark-${++runId}`
    const root = make("g", { class: "spark-run" }, svg)
    const a = centre(from)
    const b = centre(to)
    const dist = Math.hypot(b.x - a.x, b.y - a.y)
    const height = Math.max(from.h, to.h)
    const T = dist < 4 ? 300 : Math.min(560, 340 + dist * 0.3)

    if (dist >= 4) {
      // The streak: brightest at the head, fading to nothing at the tail.
      const grad = make("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1: a.x, y1: a.y, x2: b.x, y2: b.y }, root)
      make("stop", { offset: "0", class: "spark-stop-tail" }, grad)
      make("stop", { offset: "0.7", class: "spark-stop-mid" }, grad)
      make("stop", { offset: "1", class: "spark-stop-head" }, grad)
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
      const streak = make(
        "rect",
        { x: a.x, y: a.y - height * 0.3, width: dist, height: height * 0.6, rx: height * 0.3, opacity: 0, fill: `url(#${id})`, transform: `rotate(${angle} ${a.x} ${a.y})`, class: "spark-streak" },
        root
      )
      streak.animate([{ opacity: 0 }, { opacity: 1, offset: 0.18 }, { opacity: 0, offset: 0.8 }, { opacity: 0 }], { duration: T, easing: "ease-out", fill: "forwards" })
      // A hot leading edge that runs the length of the path ahead of the glow.
      const head = make("ellipse", { cx: a.x, cy: a.y, rx: Math.min(26, Math.max(10, height * 0.5)), ry: Math.min(12, height * 0.32), opacity: 0, class: "spark-head" }, root)
      head.animate(
        [
          { opacity: 0, transform: "translate(0px, 0px)" },
          { opacity: 1, offset: 0.1 },
          { opacity: 1, offset: 0.75, transform: `translate(${(b.x - a.x).toFixed(1)}px, ${(b.y - a.y).toFixed(1)}px)` },
          { opacity: 0, transform: `translate(${(b.x - a.x).toFixed(1)}px, ${(b.y - a.y).toFixed(1)}px)` },
        ],
        { duration: T * 0.8, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "forwards" }
      )

      // After-images: the control's outline left behind along the path, strobing out one after another.
      for (let i = 1; i <= 5; i++) {
        const t = i / 6
        const w = from.w + (to.w - from.w) * t
        const h = from.h + (to.h - from.h) * t
        const cx = a.x + (b.x - a.x) * t
        const cy = a.y + (b.y - a.y) * t
        const rr = from.r + (to.r - from.r) * t
        const ghost = make("rect", { x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: rr, opacity: 0, class: "spark-ghost" }, root)
        ghost.animate([{ opacity: 0 }, { opacity: 0.75 - i * 0.1, offset: 0.1 + i * 0.1 }, { opacity: 0 }], { duration: T, easing: "linear", fill: "both" })
      }

      // Lightning, struck again every few frames, which is what makes it crackle. Three strikes at once,
      // dimmed between strikes but never fully dark and thin, so the flicker stays far below the WCAG
      // 2.3.1 flash threshold. Each strike is the next shape in the approved library.
      const spread = height * 1.1 * scale
      const strikes = 7
      for (let k = 0; k < 3; k++) {
        const group = make("g", { class: k === 0 ? "spark-bolts" : "spark-bolts spark-bolts-thin" }, root)
        let n = 0
        const restrike = () => {
          if (!root.isConnected) return
          if (n++ >= strikes) {
            group.remove()
            return
          }
          strike(group, a, b, spread)
          group.animate([{ opacity: 1 }, { opacity: 0.5 }], { duration: T / strikes, easing: "steps(2, end)" })
          setTimeout(restrike, T / strikes)
        }
        setTimeout(restrike, k * 25)
      }
    }

    // The landing: a flare round the new selection and sparks thrown off its edges.
    const flare = make("rect", { x: to.x, y: to.y, width: to.w, height: to.h, rx: to.r, opacity: 0, class: "spark-flare" }, root)
    flare.animate(
      [
        { opacity: 0, transform: "scale(1)" },
        { opacity: 1, transform: "scale(1.04)", offset: 0.55 },
        { opacity: 0, transform: "scale(1.14)" },
      ],
      { duration: T * 0.9, delay: T * 0.35, easing: "ease-out", fill: "both" }
    )
    const dir = Math.sign(b.x - a.x) || 1
    for (let i = 0; i < 14; i++) {
      const ang = (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * Math.PI * 1.3
      const r0 = to.h * 0.45
      const r1 = r0 + (14 + Math.random() * 26) * scale
      const sx = b.x + Math.cos(ang) * (to.w / 2) * 0.9
      const sy = b.y + Math.sin(ang) * r0 * 0.6
      const ex = sx + Math.cos(ang) * (r1 - r0)
      const ey = sy + Math.sin(ang) * (r1 - r0)
      const s = make("line", { x1: sx, y1: sy, x2: ex, y2: ey, opacity: 0, class: "spark-particle" }, root)
      s.animate(
        [
          { opacity: 0, transform: "translate(0px, 0px)" },
          { opacity: 1, offset: 0.2 },
          { opacity: 0, transform: `translate(${((ex - sx) * 0.8).toFixed(1)}px, ${((ey - sy) * 0.8).toFixed(1)}px)` },
        ],
        { duration: 260 + Math.random() * 220, delay: T * 0.45, easing: "ease-out", fill: "both" }
      )
    }
    // Arcs crawl round the new selection's edge after it lands, then die away.
    const arcs = make("g", { class: "spark-bolts spark-bolts-thin" }, root)
    let m = 0
    const crawl = () => {
      if (!root.isConnected) return
      if (m++ >= 6) return arcs.remove()
      perimeterArc(arcs, to)
      arcs.animate([{ opacity: 1 }, { opacity: 0.45 }], { duration: 55, easing: "steps(2, end)" })
      setTimeout(crawl, 55)
    }
    setTimeout(crawl, T * 0.55)
    setTimeout(() => root.remove(), T * 1.6 + 500)
  }

  // Strikes are at least `minGap` ms apart (default 1200, the flash-safety spacing): a moment inside the
  // gap is announced as not drawn, so quick key presses or a pointer sweeping across controls never stack.
  const minGap = Number.isFinite(gap) ? gap : 1200
  let lastDrawn = -Infinity
  // The same moment on the wall clock, which the next page can read (see `arrive`).
  let lastDrawnAt = 0
  const ready = () => {
    const now = performance.now()
    if (now - lastDrawn < minGap) return false
    lastDrawn = now
    lastDrawnAt = Date.now()
    return true
  }
  // Every strike is drawn through here, where both rules are asked again: something may have been marked quiet
  // since it was accepted, and a stalled page can bring two strikes, each accepted in its turn, together on
  // screen. The gap is counted from the drawing, and the late one is dropped. `from` is what the strike is for.
  let lastShown = -Infinity
  const show = (paint, from = []) => {
    if (from.some(quiet)) return
    const now = performance.now()
    if (now - lastShown < minGap) return
    lastShown = lastDrawn = now
    lastDrawnAt = Date.now()
    paint()
  }
  /** Draw after the frame that shows what happened, so the press itself paints at once. */
  const later = (paint, from) => requestAnimationFrame(() => setTimeout(() => show(paint, from), 0))

  // A page keeps the time of its last strike for the next one read or shown again in this tab (a link, a
  // reload, Back or Forward), so the gap holds across pages too.
  const carry = (at) => {
    const then = Number.isFinite(at) ? Math.min(at, Date.now()) : 0
    if (then <= lastDrawnAt) return
    lastDrawnAt = then
    lastDrawn = lastShown = performance.now() - (Date.now() - then)
  }
  const load = () => {
    try {
      carry(Number(sessionStorage.getItem(CLOCK_KEY)))
    } catch {
      /* storage off: the gap holds within each page only */
    }
  }
  const save = () => {
    try {
      if (lastDrawnAt > Number(sessionStorage.getItem(CLOCK_KEY))) sessionStorage.setItem(CLOCK_KEY, String(lastDrawnAt))
    } catch {
      /* storage off */
    }
  }
  if (typeof addEventListener === "function") {
    load()
    addEventListener("pageshow", load)
    addEventListener("pagehide", save)
  }

  const between = (from, to, scale, kind, host, about) => {
    if (moment(kind)) later(() => draw(from, to, scale, host), about)
  }

  /** Run the strike from one box to another. `scale` shrinks it for small controls. */
  const run = (from, to, scale = 1, kind = "select") => between(from, to, scale, kind)

  /** Five quick strikes of the library over one box: across its middle, or along its foot. */
  const crackle = (box, foot, host, done) => {
    const g = make("g", { class: "spark-run spark-small" }, layer(host))
    const bolt = make("g", {}, g)
    const ring = make("g", {}, g)
    const y = foot ? box.y + box.h - 2 : box.y + box.h / 2
    const inset = foot ? Math.min(box.r, box.w / 4) + 6 : 6
    let n = 0
    const go = () => {
      if (n++ >= 5) {
        g.remove()
        done?.()
        return
      }
      strike(bolt, { x: box.x + inset, y }, { x: box.x + box.w - inset, y }, foot ? 10 : box.h * 0.4)
      perimeterArc(ring, box)
      g.animate([{ opacity: 1 }, { opacity: 0.5 }], { duration: 60, easing: "steps(2, end)" })
      setTimeout(go, 60)
    }
    go()
  }

  /** May a strike be drawn now? Says so to `announce` either way. */
  const moment = (kind) => {
    const drawn = lib.length > 0 && !still() && enabled() && ready()
    announce({ kind, drawn })
    return drawn
  }

  /** A short charge across a control, for a pointer arriving on a primary action. One at a time per control. */
  const charging = new WeakSet()
  const charge = (el) => {
    if (charging.has(el) || quiet(el) || !moment("charge")) return
    show(
      () => {
        charging.add(el)
        crackle(boxOf(el), false, hostFor(el), () => charging.delete(el))
      },
      [el]
    )
  }

  const strikeOver = (el, about, opened, foot) => {
    if (about.some(quiet) || !moment("press")) return
    const before = boxOf(el)
    later(() => {
      // The press may have moved the control (a row above closing) or removed it (a notice dismissed).
      const after = el.isConnected ? boxOf(el) : before
      crackle(after.w > 0 ? after : before, foot, hostFor(el, opened))
    }, about)
  }

  /**
   * The answer to a press or a tap: a short strike over `el` (rows and cells: along the foot), drawn after
   * the frame that shows what the press did. `opened` is the popover or dialog the press opens, so the
   * strike is drawn over it.
   */
  const press = (el, { opened, foot = el.matches?.(ROWS) ?? false } = {}) => strikeOver(el, [el, opened], opened, foot)

  /** The sliding indicator stretches and flares as it lands (Web Animations: no style attribute). */
  const stretch = (scope) => {
    if (still() || quiet(scope)) return
    scope.querySelector('[data-slot="spark"]')?.animate(
      [
        { scale: "1 1", filter: "brightness(1)" },
        { scale: "1.28 0.82", filter: "brightness(1.9) saturate(1.3)", offset: 0.35 },
        { scale: "0.96 1.04", filter: "brightness(1.35)", offset: 0.7 },
        { scale: "1 1", filter: "brightness(1)" },
      ],
      { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
    )
  }

  const bound = new WeakSet()
  const selected = (scope) => scope.querySelector(':is(label:has(:checked), [aria-selected="true"])')

  /**
   * Watch every `[data-spark-scope]` (Segmented, TabsList): when the chosen option changes, run the strike
   * from the old one to the new one and stretch the indicator. Scopes already watched are skipped, and the
   * returned function stops watching the ones this call bound.
   */
  const watch = (root = document) => {
    const stops = []
    for (const scope of root.querySelectorAll("[data-spark-scope]")) {
      if (bound.has(scope)) continue
      bound.add(scope)
      let last = selected(scope)
      const moved = () => {
        const now = selected(scope)
        if (!now || now === last) return
        // The previous option has not moved: choosing changes only what sits below the group, so both
        // boxes are read now, with no listeners keeping a remembered position up to date.
        // A quiet region stays quiet, inside a dialog too.
        if (quiet(scope) || quiet(now)) {
          last = now
          return
        }
        if (last?.isConnected && !quiet(last)) between(boxOf(last), boxOf(now), 0.9, "select", hostFor(scope), [scope, last, now])
        stretch(scope)
        last = now
      }
      const observer = new MutationObserver(moved)
      scope.addEventListener("change", moved)
      observer.observe(scope, { subtree: true, attributeFilter: ["aria-selected"] })
      stops.push(() => {
        scope.removeEventListener("change", moved)
        observer.disconnect()
        bound.delete(scope)
      })
    }
    return () => stops.splice(0).forEach((stop) => stop())
  }

  /**
   * The page a visitor has just arrived on, after `listen` saw them follow a link of this site: the strike
   * runs along the header to the current page's link, or to the Menu button where the links are folded
   * away. It draws only on the page that link named, never to a control inside `[data-spark="off"]`, and
   * waits out the gap since the last strike on the page before, which holds for this page's strikes too.
   * Call it once, when the page is read.
   */
  const arrive = () => {
    let record
    try {
      record = JSON.parse(sessionStorage.getItem(PAGE_KEY))
      sessionStorage.removeItem(PAGE_KEY)
    } catch {
      return
    }
    if (!record) return
    // The last page's strike counts towards this page's gap, whether or not one is drawn now.
    carry(record.at)
    if (record.to !== undefined && record.to !== pageOf(location)) return
    const to = firstShown('[data-slot="site-nav-link"][data-current="true"]') ?? firstShown('[data-slot="site-menu-button"]')
    const brand = firstShown('[data-slot="site-header"] [data-slot="site-brand"]')
    const from = asBox(record.from) ?? (brand ? boxOf(brand) : undefined)
    if (!to || !from || quiet(to)) return
    const wait = minGap - (performance.now() - lastDrawn)
    const go = () => {
      if (!quiet(to)) between(from, boxOf(to), 1, "page", undefined, [to])
    }
    if (wait > 0) setTimeout(go, Math.ceil(wait) + 1)
    else go()
  }

  /**
   * Answer every press under `root` with the lightning, by touch, mouse or keyboard: buttons, header and
   * menu links, the menu opening, a disclosure opening, product cells and linked cards, and radio groups
   * that are not a Segmented. It listens for `click` and `change`, which a finger that scrolls never sends.
   * A press that closes something is quiet. A link to another page of this site is remembered for that page's
   * `arrive`, unless a later handler cancels the click. Returns the stop function.
   */
  const listen = (root = document) => {
    const chosen = new WeakMap()
    const groupOf = (input) => input.form ?? input.ownerDocument
    const remember = (input) => {
      const group = chosen.get(groupOf(input)) ?? new Map()
      const last = group.get(input.name)
      group.set(input.name, input)
      chosen.set(groupOf(input), group)
      return last
    }
    for (const input of root.querySelectorAll('input[type="radio"]:checked')) if (input.name) remember(input)
    const changed = (event) => {
      const input = event.target
      if (!input.matches?.('input[type="radio"]') || input.closest('[data-spark-scope]') || quiet(input)) return
      // Radios without a name are each on their own: there is no group to run between.
      const last = input.name ? remember(input) : undefined
      const label = (i) => i.labels?.[0] ?? i
      // The strike is drawn on the labels, which may sit apart from their radios, in a quiet region.
      if (quiet(label(input))) return
      if (last && last !== input && last.isConnected && !quiet(label(last)))
        between(boxOf(label(last)), boxOf(label(input)), 0.7, "select", hostFor(input), [input, label(input), label(last)])
      else strikeOver(label(input), [input, label(input)], undefined, false)
    }
    // The link being followed. Each click counts once its own dispatch has ended, so a cancelled one neither is
    // recorded nor replaces an earlier one. The record is written again as the page is left, with the time of any
    // strike drawn meanwhile.
    const waiting = new Set()
    let accepted
    const write = () => {
      if (!accepted) return
      try {
        sessionStorage.setItem(PAGE_KEY, JSON.stringify({ from: accepted.from, to: accepted.to, at: lastDrawnAt }))
      } catch {
        /* storage off: no strike on the next page, nothing else changes */
      }
    }
    const accept = (click) => {
      if (!waiting.delete(click) || click.event.defaultPrevented) return
      accepted = click
      write()
    }
    const left = () => {
      for (const click of waiting) accept(click)
      write()
      accepted = undefined
    }
    const clicked = (event) => {
      const target = event.target
      if (!target?.closest || target.closest('[data-spark="off"], [data-spark-scope], :disabled, [aria-disabled="true"]')) return
      // A quiet button stays quiet inside a linked card too.
      const button = target.closest('[data-slot="button"]')
      if (button && !button.matches(ACROSS) && !button.matches(ROWS)) return
      const el = target.closest(`${ACROSS}, ${ROWS}`)
      if (!el) return
      // Closing is quiet: only what opens is answered.
      const disclosure = el.matches("summary") ? el.parentElement : undefined
      if (disclosure?.open) return
      const leaving = leavesFor(event, target)
      const id = el.getAttribute("popovertarget") ?? el.getAttribute("commandfor")
      const opened = id ? document.getElementById(id) : undefined
      let from
      if (leaving) {
        const current = firstShown('[data-slot="site-nav-link"][data-current="true"]')
        from = current ? boxOf(current) : undefined
      }
      // A header or menu link that leaves gets its strike on the page it opens, not a cut one here.
      if (opened) {
        const over = el.closest('[data-slot="site-header"]') ?? el
        if (!closes(el, opened)) strikeOver(over, [el, over, opened], opened, false)
      } else if (!(leaving && el.matches(NAV_LINKS))) press(el)
      if (!leaving) return
      const click = { from, to: pageOf(leaving), event }
      waiting.add(click)
      setTimeout(accept, 0, click)
    }
    root.addEventListener("click", clicked, true)
    root.addEventListener("change", changed)
    globalThis.addEventListener?.("pagehide", left)
    return () => {
      globalThis.removeEventListener?.("pagehide", left)
      root.removeEventListener("click", clicked, true)
      root.removeEventListener("change", changed)
    }
  }

  return { run, charge, press, listen, arrive, stretch, watch, boxOf, asBox }
}
