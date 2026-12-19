/**
 * The Ember spark: when a choice moves, a strike runs from the old option to the new one. Decoration
 * only: one aria-hidden SVG over the page that never takes the pointer or the focus, made when needed and
 * emptied after each run. Nothing is drawn under prefers-reduced-motion or in forced colours, and the page
 * works the same without it. Shapes are SVG attributes and the Web Animations API, so no style attribute
 * is ever written (the products' CSP forbids one).
 *
 * The lightning itself is not made here. `bolts` is the approved lightning's own shapes, written once by
 * the logo engine (a fixed library of strikes as fractions of a run); this file only scales, places,
 * rotates and fades them, so it holds none of the recipe. Every other look (the streak, the after-images,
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
  let overlay
  let runId = 0
  let next = 0

  const layer = () => {
    if (!overlay || !overlay.isConnected) {
      overlay = make("svg", { "data-slot": "spark-overlay", "aria-hidden": "true", focusable: "false" })
      document.body.appendChild(overlay)
    }
    overlay.setAttribute("viewBox", `0 0 ${innerWidth} ${innerHeight}`)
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

  const draw = (from, to, scale) => {
    const svg = layer()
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
  const ready = () => {
    const now = performance.now()
    if (now - lastDrawn < minGap) return false
    lastDrawn = now
    return true
  }

  /** Run the strike from one box to another. `scale` shrinks it for small controls. */
  const run = (from, to, scale = 1, kind = "select") => {
    const drawn = lib.length > 0 && !still() && enabled() && ready()
    announce({ kind, drawn })
    if (!drawn) return
    // Draw after the frame that shows the new selection, so the click itself paints at once and the
    // strike follows a frame later.
    requestAnimationFrame(() => setTimeout(() => draw(from, to, scale), 0))
  }

  /** A short charge across a control, for a pointer arriving on a primary action. One at a time per control. */
  const charging = new WeakSet()
  const charge = (el) => {
    if (charging.has(el)) return
    const drawn = lib.length > 0 && !still() && enabled() && ready()
    announce({ kind: "charge", drawn })
    if (!drawn) return
    charging.add(el)
    const box = boxOf(el)
    const g = make("g", { class: "spark-run spark-small" }, layer())
    const bolt = make("g", {}, g)
    const ring = make("g", {}, g)
    const y = box.y + box.h / 2
    let n = 0
    const go = () => {
      if (n++ >= 5) {
        g.remove()
        charging.delete(el)
        return
      }
      strike(bolt, { x: box.x + 6, y }, { x: box.x + box.w - 6, y }, box.h * 0.4)
      perimeterArc(ring, box)
      g.animate([{ opacity: 1 }, { opacity: 0.5 }], { duration: 60, easing: "steps(2, end)" })
      setTimeout(go, 60)
    }
    go()
  }

  /** The sliding indicator stretches and flares as it lands (Web Animations: no style attribute). */
  const stretch = (scope) => {
    if (still()) return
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
        if (last?.isConnected) run(boxOf(last), boxOf(now), 0.9, "select")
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

  return { run, charge, stretch, watch, boxOf, asBox }
}
