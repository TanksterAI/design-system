// checkFocusIndicators against real pages in Chromium: a 40% ring fails, a full ring passes, a control with
// no indicator fails, a field whose border turns opaque on focus passes, and a ring that is always there does
// not count. Uses Playwright's own Chromium, or CHROMIUM_PATH; with neither the suite is skipped (CI's
// browser projects cover the rest). No screenshots, so no baselines.
import { existsSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest"
import { chromium, type Browser, type Page } from "playwright"

const { checkFocusIndicators, checkInteractionStates } = await import("../packages/css/dist/ui-checks.mjs")

const executablePath = process.env.CHROMIUM_PATH
const available = executablePath ? existsSync(executablePath) : existsSync(chromium.executablePath())
// CI has no Chromium in the unit job: a missing browser there is a failure, never a silent skip.
if (!available && process.env.CI) throw new Error("ui-checks-focus: Chromium is missing and CI is set; install it (npx playwright install chromium) or set CHROMIUM_PATH")

const page = (css: string, body: string) => `<!doctype html><style>body{background:#fff;margin:20px}button,input,a{margin:12px;display:block;font:16px sans-serif}${css}</style>${body}`

describe.skipIf(!available)("checkFocusIndicators in Chromium", () => {
  let browser: Browser
  let p: Page
  beforeAll(async () => {
    browser = await chromium.launch(executablePath ? { executablePath } : {})
  })
  afterAll(async () => {
    await browser?.close()
  })
  const run = async (css: string, body: string, options?: { maxStops?: number }) => {
    p = await browser.newPage()
    try {
      await p.setContent(page(css, body))
      return await checkFocusIndicators(p as never, options)
    } finally {
      await p.close()
    }
  }

  test("a ring at 40% opacity fails", async () => {
    const out = await run("button{outline:none}button:focus-visible{box-shadow:0 0 0 3px rgb(0 100 255 / 0.4)}", "<button id=a>Go</button>")
    expect(out).toEqual([expect.stringMatching(/painted at 40% opacity/)])
  })

  test("a full-strength ring passes", async () => {
    expect(await run("button{outline:none}button:focus-visible{box-shadow:0 0 0 3px rgb(0 100 255)}", "<button>Go</button>")).toEqual([])
  })

  test("a control with no indicator fails", async () => {
    expect(await run("button{outline:none}", "<button id=a>Go</button>")).toEqual([expect.stringMatching(/no visible focus indicator on button#a/)])
  })

  test("an input-style border that turns opaque on focus passes, even with a faded halo", async () => {
    const css = "input{outline:none;border:1px solid rgb(0 0 0 / 0.2)}input:focus-visible{border-color:rgb(0 100 255);box-shadow:0 0 0 3px rgb(0 100 255 / 0.4)}"
    expect(await run(css, "<input aria-label=x>")).toEqual([])
  })

  test("a ring that is always painted does not count as a focus indicator", async () => {
    expect(await run("button{outline:none;box-shadow:0 0 0 3px rgb(0 100 255)}", "<button>Go</button>")).toEqual([expect.stringMatching(/no visible focus indicator/)])
  })

  test("a border that focus draws is judged against the surface, not a colour that was never painted", async () => {
    for (const none of ["border:none", "border:0 solid"]) for (const colour of ["#123a8a", "#111"]) {
      const css = `button{outline:none;color:#111;${none}}button:focus-visible{border:3px solid ${colour}}`
      expect(await run(css, "<button>Go</button>"), css).toEqual([])
    }
    expect(await run("button{outline:none;border:none}button:focus-visible{border:3px solid #ddd}", "<button>Go</button>")).toEqual([expect.stringMatching(/too weak for 3:1/)])
  })

  test("a border change that is barely distinct from its unfocused state is reported as weak", async () => {
    const css = "input{outline:none;border:1px solid rgb(200 200 200)}input:focus-visible{border-color:rgb(190 190 190)}"
    const out = await run(css, "<input aria-label=x>")
    expect(out).toEqual([expect.stringMatching(/focus border on input changes to a colour only 1\.\d+:1.*too weak for 3:1/)])
  })

  test("a border change clearly distinct from its unfocused state and surface passes", async () => {
    const css = "input{outline:none;border:1px solid rgb(200 200 200)}input:focus-visible{border-color:rgb(0 60 160)}"
    expect(await run(css, "<input aria-label=x>")).toEqual([])
  })

  test("a page with no reachable Tab stop is reported, not passed", async () => {
    expect(await run("", "<p>Nothing to focus here.</p>")).toEqual([expect.stringMatching(/no focusable control was reached by Tab/)])
  })

  test("a modern colour space is parsed, not reported as unparsed", async () => {
    // The unparsed branch (an unreadable colour fails instead of passing as full strength) cannot be
    // reached with a colour Chromium itself computed, so this pins the other side: oklab shadows measure.
    const out = await run("button{outline:none}button:focus-visible{box-shadow:0 0 0 3px color-mix(in oklab,rgb(0 100 255) 40%,transparent)}", "<button>Go</button>")
    expect(out).toEqual([expect.stringMatching(/painted at 40% opacity/)])
  })

  test("two stops that share text are both checked, and Tab wrapping to the first ends the walk", async () => {
    const out = await run("a{outline:none}", "<a href=#1>Same</a><a href=#2>Same</a>")
    expect(out).toEqual([expect.stringMatching(/no visible focus indicator on a$/)])
  })

  test("hitting maxStops is reported, and maxStops must be a positive integer", async () => {
    const body = Array.from({ length: 5 }, (_, i) => `<button>${i}</button>`).join("")
    const out = await run("", body, { maxStops: 3 })
    expect(out).toEqual([expect.stringMatching(/stopped after 3 Tab stops/)])
    await expect(run("", body, { maxStops: 0 })).rejects.toThrow(/positive integer/)
  })

  test("exactly maxStops stops is not reported as truncated", async () => {
    const body = Array.from({ length: 3 }, () => "<button>x</button>").join("")
    expect(await run("button{outline:none}button:focus-visible{outline:2px solid rgb(0 100 255)}", body, { maxStops: 3 })).toEqual([])
  })

  test("a faded ancestor or element fades the indicator", async () => {
    expect(await run("button{outline:none;opacity:.4}button:focus-visible{outline:3px solid rgb(0 100 255)}", "<button>Go</button>")).toEqual([expect.stringMatching(/painted at 40% opacity/)])
    expect(await run("div{opacity:.4}button{outline:none}button:focus-visible{outline:3px solid rgb(0 100 255)}", "<div><button>Go</button></div>")).toEqual([expect.stringMatching(/painted at 40% opacity/)])
  })

  test("stops before an autofocused control are walked too", async () => {
    const out = await run("button{outline:none}button.ok:focus-visible{outline:3px solid rgb(0 100 255)}", '<button id=first>A</button><button class=ok autofocus>B</button>')
    expect(out).toEqual([expect.stringMatching(/no visible focus indicator on button#first/)])
  })

  test("an autofocus the browser has not applied yet when the walk starts is not taken for a control that gives focus away", async () => {
    const p = await browser.newPage()
    try {
      await p.setContent(page("button{outline:none}button.ok:focus-visible{outline:3px solid rgb(0 100 255)}", "<button id=first>A</button>"))
      // The control goes in and the walk's reset starts in one task, so no frame can apply autofocus in between.
      // One frame later, before the first Tab, the browser has applied it.
      const active: { before: string; after: string }[] = []
      const evaluate = async (fn: (arg?: unknown) => unknown, arg?: unknown) => {
        if (!String(fn).includes("w.__uiChecksStops = []")) return p.evaluate(fn, arg)
        active.push(await p.evaluate(`(async () => {
          document.body.insertAdjacentHTML("beforeend", "<button id=late class=ok autofocus>B</button>")
          let focused = false
          document.getElementById("late").addEventListener("focus", () => { focused = true }, { once: true })
          const before = document.activeElement.tagName
          await (${String(fn)})()
          await new Promise((done) => requestAnimationFrame(done))
          return { before, after: focused ? "autofocused" : "not focused" }
        })()`))
      }
      const out = await checkFocusIndicators({ evaluate, keyboard: p.keyboard } as never)
      expect(active).toEqual([{ before: "BODY", after: "autofocused" }])
      expect(out).toEqual([expect.stringMatching(/no visible focus indicator on button#first/)])
    } finally {
      await p.close()
    }
  })

  test("a colour that serialises like a sentinel is still measured", async () => {
    expect(await run("button{outline:none}button:focus-visible{outline:3px solid #123456}", "<button>Go</button>")).toEqual([])
    expect(await run("button{outline:none}button:focus-visible{outline:3px solid #654321}", "<button>Go</button>")).toEqual([])
  })

  test("a repeat that is not the first stop is reported, not silently ended", async () => {
    p = await browser.newPage()
    try {
      await p.setContent(page("button{outline:none}button:focus-visible{outline:2px solid rgb(0 100 255)}", "<button id=a>1</button><button id=b>2</button><button id=c>3</button><script>c.addEventListener('keydown',e=>{if(e.key==='Tab'){e.preventDefault();b.focus()}})</script>"))
      expect(await checkFocusIndicators(p as never)).toEqual([expect.stringMatching(/Tab went back to button#b/)])
    } finally {
      await p.close()
    }
  })

  test("a page without a keyboard is refused with a clear error", async () => {
    await expect(checkFocusIndicators({ evaluate: async () => undefined } as never)).rejects.toThrow(/needs a page with a keyboard/)
  })

  const RING = "button{outline:none}button:focus-visible{outline:3px solid rgb(0 100 255)}"
  const bare = "button{outline:none}"

  test.each(["date", "time", "datetime-local"])("a %s input first in the order does not end the walk", async (type) => {
    const out = await run(`${bare}input:focus-visible{outline:3px solid rgb(0 100 255)}`, `<input type=${type} aria-label=when><button id=after>Go</button>`)
    expect(out).toEqual([expect.stringMatching(/no visible focus indicator on button#after/)])
  })

  test("controls in a shadow root and in a same-origin frame are walked", async () => {
    const shadow = `<div id=host></div><button id=after>Go</button><script>host.attachShadow({mode:"open"}).innerHTML="<style>button{outline:none}</style><button id=in1>1</button><button id=in2>2</button>"</script>`
    expect(await run(bare, shadow)).toEqual(["in1", "in2", "after"].map((id) => expect.stringContaining(`button#${id}`)))
    const frame = `<iframe title=f srcdoc="<style>button{outline:none}</style><button id=framed>1</button>"></iframe><button id=after>Go</button>`
    expect(await run(bare, frame)).toEqual(["framed", "after"].map((id) => expect.stringContaining(`button#${id}`)))
  })

  test("a ring offset in the background's own colour does not stand in for the ring", async () => {
    const offset = (ring: string) => `button{outline:none}button:focus-visible{box-shadow:0 0 0 2px #fff${ring}}`
    for (const css of [offset(""), offset(",0 0 0 5px rgb(0 100 255 / .4)"), "button{outline:none}button:focus-visible{outline:3px solid #fff}"]) {
      expect(await run(css, "<button>Go</button>"), css).toEqual([expect.stringMatching(/focus indicator on button/)])
    }
    expect(await run(offset(",0 0 0 5px rgb(0 100 255)"), "<button>Go</button>")).toEqual([])
    expect(await run(RING, "<button>Go</button>")).toEqual([])
  })

  test("an outline on a neighbour nobody can see is not an indicator", async () => {
    const css = (hide: string) => `button{outline:none}button:focus-visible+span{outline:3px solid #000}span{${hide}}`
    for (const hide of ["display:none", "visibility:hidden", "display:block;position:absolute;width:1px;height:1px;overflow:hidden"]) {
      expect(await run(css(hide), "<button>Go</button><span>x</span>"), hide).toEqual([expect.stringMatching(/no visible focus indicator on button/)])
    }
    expect(await run(css("display:block"), "<button>Go</button><span>x</span>")).toEqual([])
  })

  test("an indicator too thin or cut off to see does not count", async () => {
    const thin = "button{outline:none}button:focus-visible{box-shadow:0 0 0 0.4px #000}"
    const clipped = "button{outline:none;clip-path:inset(0)}button:focus-visible{outline:3px solid #000}"
    const boxed = "div{overflow:hidden;width:80px;height:30px}button{outline:none;display:block;margin:0;width:80px;height:30px}button:focus-visible{outline:3px solid #000}"
    for (const css of [thin, clipped, boxed]) expect(await run(css, "<div><button>Go</button></div>"), css).toEqual([expect.stringMatching(/no visible focus indicator on button/)])
    // Inside the box nothing is cut off.
    expect(await run(boxed + "button:focus-visible{outline-offset:-3px}", "<div><button>Go</button></div>")).toEqual([])
  })

  test("an indicator on a wrapper counts only when the wrapper holds one control", async () => {
    const css = "button{outline:none}form:focus-within{outline:3px solid #000}"
    expect(await run(css, "<form><button>1</button></form>")).toEqual([])
    expect(await run(css, "<form><button id=a>1</button><button id=b>2</button></form>")).toEqual(["a", "b"].map((id) => expect.stringMatching(new RegExp(`no visible focus indicator on button#${id}`))))
    // Controls nobody can reach do not make it ambiguous.
    for (const gone of ["style=visibility:hidden", "inert", "disabled"]) expect(await run(css, `<form><button>1</button><button ${gone}>2</button></form>`), gone).toEqual([])
    // A search box: the wrapper's ring is the input's alone, and the clear button has its own.
    const search = "input,button{outline:none}form:has(input:focus){box-shadow:0 0 0 3px #000}button:focus{box-shadow:0 0 0 3px #00f}"
    expect(await run(search, "<form><input aria-label=q><button>Clear</button></form>")).toEqual([])
    expect(await run(css.replace("outline:3px", "border:3px"), "<form><button id=a>1</button><button id=b>2</button></form>")).toHaveLength(2)
    expect(await run("button{outline:none}section:focus-within{outline:3px solid #000}", "<section data-slot=card><p><button id=a>1</button></p><p><button id=b>2</button></p></section>")).toHaveLength(2)
  })

  test("a control that gives focus away is reported, and the walk goes on past it", async () => {
    const out = await run(`${RING}#c:focus-visible{outline:none}`, "<button id=a>1</button><button id=b onfocus=this.blur()>2</button><button id=c>3</button>")
    expect(out).toEqual([expect.stringMatching(/focus leaves button#b as soon as it arrives.*F55/), expect.stringMatching(/no visible focus indicator on button#c/)])
  })

  test("a control that gives focus away a moment later is reported too", async () => {
    const out = await run(RING, `<button id=a>1</button><button id=b onfocus="setTimeout(()=>this.blur(),20)">2</button><button id=c>3</button>`)
    expect(out).toEqual([expect.stringMatching(/focus leaves button#b as soon as it arrives.*F55/)])
  })

  test("a control that passes focus straight to another is reported, and the other is still checked", async () => {
    const css = `${RING}#c:focus-visible{outline:none}`
    const pass = (to: string) => `<button id=a>1</button><button id=b onfocus="document.getElementById('${to}').focus()">2</button><button id=c>3</button>`
    expect(await run(css, pass("c"))).toEqual([expect.stringMatching(/focus leaves button#b as soon as it arrives.*F55/), expect.stringMatching(/no visible focus indicator on button#c/)])
    expect((await run(css, pass("a")))[0]).toMatch(/focus leaves button#b/)
    expect(await run(RING, `<button id=a>1</button><button id=b onfocus="setTimeout(()=>document.getElementById('c').focus(),20)">2</button><button id=c>3</button>`)).toEqual([expect.stringMatching(/focus leaves button#b/)])
    // A focus guard passes focus on by design, and is hidden from everyone.
    expect(await run(RING, `<button id=a>1</button><span tabindex=0 aria-hidden=true onfocus="document.getElementById('c').focus()"></span><button id=c>3</button>`)).toEqual([])
  })

  test("a control in a frame that gives focus away is named, however deep the frame, and not the frame", async () => {
    const framed = (inner: string) => `<iframe id=f title=f srcdoc="${inner.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"></iframe>`
    const style = `<style>${RING}</style>`
    const pass = `${style}<button id=x onfocus="document.getElementById('y').focus()">1</button><button id=y>2</button>`
    const drop = `${style}<button id=x onfocus="this.blur()">1</button><button id=y>2</button>`
    const guard = `${style}<span id=x tabindex=0 aria-hidden=true onfocus="document.getElementById('y').focus()"></span><button id=y>2</button>`
    const left = [expect.stringMatching(/^focus leaves button#x as soon as it arrives.*F55/)]
    for (const [what, inner] of Object.entries({ pass, drop })) {
      expect(await run(RING, `<button id=a>1</button>${framed(inner)}<button id=b>2</button>`), what).toEqual(left)
      expect(await run(RING, `<button id=a>1</button>${framed(framed(inner))}<button id=b>2</button>`), `${what}, nested`).toEqual(left)
    }
    expect(await run(RING, `<button id=a>1</button>${framed(guard)}<button id=b>2</button>`)).toEqual([])
    const shadow = `<button id=a>1</button><div id=h></div><button id=b>2</button><script>h.attachShadow({mode:"open"}).innerHTML=${JSON.stringify(framed(pass))}</script>`
    expect(await run(RING, shadow)).toEqual(left)
  })

  test("a frame that loads while the page is walked is watched, and every listener is taken out again", async () => {
    const p = await browser.newPage()
    try {
      await p.addInitScript(() => {
        const w = window as never as { live: number }
        w.live = 0
        const seen = new Set<unknown>()
        const [add, remove] = [window.addEventListener, window.removeEventListener]
        window.addEventListener = function (this: Window, n: string, f: never, o: never) { if (n === "focus") { seen.add(f); w.live = seen.size } return add.call(this ?? window, n, f, o) } as never
        window.removeEventListener = function (this: Window, n: string, f: never, o: never) { if (n === "focus") { seen.delete(f); w.live = seen.size } return remove.call(this ?? window, n, f, o) } as never
      })
      const inner = `<style>${RING}</style><button id=x onfocus='document.getElementById("y").focus()'>1</button><button id=y>2</button>`
      await p.route("http://focus.test/", (route) => route.fulfill({ contentType: "text/html", body: page(RING, `<button id=a onfocus="if(!f.srcdoc)f.srcdoc=f.dataset.later">1</button><button id=c>2</button><button id=d>3</button><iframe id=f title=f data-later="${inner.replaceAll('"', "&quot;")}"></iframe>`) }))
      await p.goto("http://focus.test/")
      expect(await checkFocusIndicators(p as never)).toEqual([expect.stringMatching(/^focus leaves button#x/)])
      expect(await Promise.all(p.frames().map((f) => f.evaluate(() => (window as never as { live: number }).live)))).toEqual([0, 0])
      expect(await p.evaluate(() => Object.keys(window).filter((k) => k.startsWith("__uiChecks")))).toEqual([])
      // A walk that fails part-way clears up as well.
      const keyboard = { press: () => Promise.reject(new Error("closed")) }
      await expect(checkFocusIndicators({ evaluate: p.evaluate.bind(p), keyboard } as never)).rejects.toThrow("closed")
      expect(await Promise.all(p.frames().map((f) => f.evaluate(() => (window as never as { live: number }).live)))).toEqual([0, 0])
    } finally {
      await p.close()
    }
  })

  test("a page whose clock is stopped ends the check with a clear error, and is put back as it was", async () => {
    const body = `<style>${RING}</style><details name=g><summary>More</summary>x</details>`
    const pauseClock = async (p: Page) => {
      await p.clock.install({ time: 0 })
      await p.goto("http://clock.test/")
      await p.clock.pauseAt(1000)
      return () => p.clock.resume()
    }
    const pauseVirtualTime = async (p: Page) => {
      await p.goto("http://clock.test/")
      const cdp = await p.context().newCDPSession(p)
      await cdp.send("Emulation.setVirtualTimePolicy", { policy: "pause" })
      // No budget: when one is spent, virtual time stops again.
      return () => cdp.send("Emulation.setVirtualTimePolicy", { policy: "advance" })
    }
    // A hidden page asks for no frame, so its walk gets as far as the timer at the first stop.
    const hidden = async (p: Page) => {
      await p.addInitScript(() => Object.defineProperty(document, "visibilityState", { get: () => "hidden" }))
      return pauseClock(p)
    }
    const cases = [
      { check: checkFocusIndicators, html: "<button>Go</button>", pause: pauseClock },
      { check: checkFocusIndicators, html: "<p>Nothing to focus</p>", pause: pauseClock },
      { check: checkFocusIndicators, html: "<button>Go</button>", pause: hidden },
      { check: checkFocusIndicators, html: "<button>Go</button>", pause: pauseVirtualTime },
      { check: checkInteractionStates, html: "<button>Go</button>", pause: pauseClock },
    ]
    // All at once: each waits out the limit.
    await Promise.all(cases.map(async ({ check, html, pause }) => {
      const p = await browser.newPage()
      try {
        await p.route("http://clock.test/", (route) => route.fulfill({ contentType: "text/html", body: page("", body + html) }))
        const resume = await pause(p)
        await expect(check(p as never)).rejects.toThrow(new RegExp(`^${check.name}: the page did not answer within 10 seconds.*page\\.clock\\.resume\\(\\)`))
        await resume()
        // What the page was still waiting for comes now, and must leave nothing behind.
        await p.evaluate(() => new Promise((done) => setTimeout(() => requestAnimationFrame(done), 100)))
        expect(await p.evaluate(() => ({ left: Object.keys(window).filter((k) => k.startsWith("__uiChecks")), open: document.querySelector("details")!.open, sheets: document.adoptedStyleSheets.length }))).toEqual({ left: [], open: false, sheets: 0 })
      } finally {
        await p.close()
      }
    }))
  }, 25_000)

  test("a frame that comes while the check is still putting the page back starts nothing again", async () => {
    const p = await browser.newPage()
    try {
      await p.route("http://clock.test/", (route) => route.fulfill({ contentType: "text/html", body: page(RING, "<button>Go</button>") }))
      await p.clock.install({ time: 0 })
      await p.goto("http://clock.test/")
      await p.clock.pauseAt(1000)
      // The clock runs again right after the walk's own clean-up, before the disclosures are put back.
      let resumed = false
      const evaluate = async (fn: (arg?: unknown) => unknown, arg?: unknown) => {
        const answer = await p.evaluate(fn, arg)
        if (!resumed && String(fn).includes("w.__uiChecksViews ?? []")) {
          resumed = true
          await p.clock.resume()
          await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 50))))
        }
        return answer
      }
      await expect(checkFocusIndicators({ evaluate, keyboard: p.keyboard } as never)).rejects.toThrow(/did not answer within 10 seconds/)
      expect(resumed).toBe(true)
      expect(await p.evaluate(() => Object.keys(window).filter((k) => k.startsWith("__uiChecks")))).toEqual([])
    } finally {
      await p.close()
    }
  }, 25_000)

  test("a step the page runs only after the check gave up on it is undone", async () => {
    // Each blocks the page once, for longer than the limit, inside one step that changes the page.
    const BLOCK = "let blocked=0;const block=()=>{if(blocked++)return;const t=performance.now();while(performance.now()-t<11500);};window.held=0;addEventListener('pointerdown',()=>{held=1},true);addEventListener('pointerup',()=>{held=0},true);"
    const cases = [
      { step: "opening the disclosures", check: checkFocusIndicators, script: "const d=document.querySelector('details');const set=d.removeAttribute;d.removeAttribute=function(n){block();return set.call(this,n)}" },
      { step: "opening a dialog", check: checkFocusIndicators, script: "const g=document.querySelector('dialog');const show=g.showModal;g.showModal=function(){block();return show.call(this)}" },
      { step: "setting up the presses", check: checkInteractionStates, script: "const b=document.querySelector('#go');const box=b.getBoundingClientRect;b.getBoundingClientRect=function(){block();return box.call(this)}" },
      { step: "pressing the mouse", check: checkInteractionStates, script: "addEventListener('pointerdown',block,true)" },
    ]
    await Promise.all(cases.map(async ({ step, check, script }) => {
      const p = await browser.newPage()
      try {
        await p.setContent(page(RING, `<button id=go onclick="window.clicks=(window.clicks??0)+1">Go</button><details name=g><summary>More</summary>x</details><dialog><button>OK</button></dialog><script>${BLOCK}${script}</script>`))
        await expect(check(p as never), step).rejects.toThrow(new RegExp(`^${check.name}: the page did not answer within 10 seconds`))
        const left = await p.evaluate(() => ({
          keys: Object.keys(window).filter((k) => k.startsWith("__uiChecks")),
          marked: document.querySelectorAll("[data-ui-checks-state]").length,
          open: [...document.querySelectorAll<HTMLDetailsElement | HTMLDialogElement>("details, dialog")].map((n) => n.open),
          name: document.querySelector("details")!.getAttribute("name"),
          sheets: document.adoptedStyleSheets.length,
          held: (window as never as { held: number }).held,
        }))
        expect(left, step).toEqual({ keys: [], marked: 0, open: [false, false], name: "g", sheets: 0, held: 0 })
        await p.click("#go")
        expect(await p.evaluate(() => (window as never as { clicks: number }).clicks), step).toBe(1)
        // And the next check is not refused.
        await expect(check(p as never), step).resolves.toBeInstanceOf(Array)
      } finally {
        await p.close()
      }
    }))
  }, 60_000)

  test("a check that gave up leaves focus on nothing, a late key press included", async () => {
    // Each blocks the page once, for longer than the limit, at a moment that leaves focus on a control.
    const block = (ms: number) => `const t=performance.now();while(performance.now()-t<${ms});`
    const cases = [
      // The Tab of Shift+Tab goes out only when the page has taken the Shift: after the clean-up was sent.
      { step: "Shift+Tab on a disabled control", check: checkInteractionStates, script: `let n=0;addEventListener('keydown',e=>{if(e.key!=='Shift'||n++)return;${block(10500)}},true)` },
      { step: "Tab to the first stop", check: checkFocusIndicators, script: `let n=0;document.querySelector('#a').addEventListener('focus',()=>{if(n++)return;${block(13000)}})` },
      { step: "the walk focusing a stop again", check: checkFocusIndicators, script: `let n=0;document.querySelector('#a').addEventListener('focus',()=>{if(n++!==1)return;${block(13000)}})` },
    ]
    await Promise.all(cases.map(async ({ step, check, script }) => {
      const p = await browser.newPage()
      try {
        await p.setContent(page(`${RING}[aria-disabled]{opacity:.5}`, `<button id=a>1</button><button id=d aria-disabled=true>2</button><button id=c>3</button><script>${script}</script>`))
        await expect(check(p as never), step).rejects.toThrow(/did not answer within 10 seconds/)
        // Past the block, and what was still to come.
        await new Promise((done) => setTimeout(done, 4000))
        expect(await p.evaluate(() => document.activeElement?.tagName), step).toBe("BODY")
      } finally {
        await p.close()
      }
    }))
  }, 30_000)

  test("a restore that fails does not leave later checks on the page refused", async () => {
    const p = await browser.newPage()
    try {
      await p.setContent(page(RING, "<details name=g><summary>More</summary>x</details><button>Go</button><script>const d=document.querySelector('details');d.setAttribute=()=>{throw new Error('no')}</script>"))
      await expect(checkFocusIndicators(p as never)).rejects.toThrow("no")
      await p.evaluate(() => delete (document.querySelector("details") as never as { setAttribute?: unknown }).setAttribute)
      await expect(checkFocusIndicators(p as never)).resolves.toBeInstanceOf(Array)
    } finally {
      await p.close()
    }
  })

  test("what a closed disclosure or dialog holds is walked, and both are closed again", async () => {
    const body = "<button id=a>1</button><details name=g><summary>More</summary><button id=in>2</button></details><details name=g open><summary>Two</summary>x</details><dialog id=d><button id=ok autofocus>OK</button><button id=no>No</button></dialog>"
    const p = await browser.newPage()
    try {
      await p.setContent(page(`${bare}#a:focus-visible,summary:focus-visible{outline:3px solid #000}`, body))
      expect(await checkFocusIndicators(p as never)).toEqual([
        expect.stringMatching(/^no visible focus indicator on button#in/),
        ...["no", "ok"].map((id) => expect.stringMatching(new RegExp(`^in dialog #d: no visible focus indicator on button#${id}`))),
      ])
      expect(await p.evaluate(() => [...document.querySelectorAll("details")].map((d) => [d.open, d.getAttribute("name")]))).toEqual([[false, "g"], [true, "g"]])
      expect(await p.evaluate(() => document.querySelector("dialog")!.open || document.adoptedStyleSheets.length > 0)).toBe(false)
    } finally {
      await p.close()
    }
  })

  test("a translucent panel is composited over what is behind it, not over white", async () => {
    const css = "body{background:#0b0b10}.panel{background:rgb(255 255 255 / .05);padding:8px}input{outline:none;border:1px solid #333;background:transparent}input:focus-visible{border-color:#cde}"
    expect(await run(css, "<div class=panel><input aria-label=x></div>")).toEqual([])
  })
})

// A stand-in page, so these need no browser: each step answers, fails or never answers as told.
describe("a UI check whose clean-up fails too", () => {
  const fake = (answer: (step: string) => Promise<unknown>) => ({ evaluate: (fn: unknown) => answer(String(fn)), keyboard: { press: async () => {} }, mouse: {} }) as never
  const failure = async (check: Promise<unknown>) => (await check.then(() => undefined, (e: unknown) => e)) as Error & { cleanupErrors?: Error[] }
  const isRestore = (step: string) => step.includes("delete w.__uiChecksOpened")

  test("the error names the limit each step really had, and keeps the first", async () => {
    vi.useFakeTimers()
    try {
      const failed = failure(checkFocusIndicators(fake(() => new Promise(() => {}))))
      await vi.advanceTimersByTimeAsync(11_000)
      const error = await failed
      expect(error.message).toMatch(/^checkFocusIndicators: the page did not answer within 10 seconds,.*The page may not be put back yet/)
      expect(error.stack).toContain("may not be put back yet")
      expect(error.cleanupErrors?.map((e) => e.message)).toEqual([expect.stringMatching(/did not answer within 1 second,/)])
    } finally {
      vi.useRealTimers()
    }
  })

  test("a setup step's error is not replaced by its clean-up's", async () => {
    const page = fake(async (step) => {
      if (step.includes("const SELECTOR")) throw new Error("setup broke")
      if (step.includes("delete w.__uiChecksWatched")) throw new Error("presses stayed")
      if (isRestore(step)) throw new Error("disclosures stayed")
      return step.includes("if (w.__uiChecksOpened) return null") ? 0 : undefined
    })
    const error = await failure(checkInteractionStates(page))
    expect(error.message).toMatch(/^setup broke The page may not be put back yet/)
    expect(error.cleanupErrors?.map((e) => e.message)).toEqual(["presses stayed", "disclosures stayed"])
  })

  test("a clean-up that fails after steps that succeeded says the page may not be put back", async () => {
    const page = fake(async (step) => {
      if (step.includes("const SELECTOR")) return { count: 0, more: false, unseen: [], names: [] }
      if (isRestore(step)) throw new Error("disclosures stayed")
      return step.includes("if (w.__uiChecksOpened) return null") ? 0 : undefined
    })
    const error = await failure(checkInteractionStates(page))
    expect(error.message).toMatch(/^disclosures stayed The page may not be put back yet/)
    expect(error.cleanupErrors).toBeUndefined()
  })

  // A Tab that lands only when the test says so, after the check gave up on it. The blurs run here, on a stub page.
  const latePress = async (marker: unknown) => {
    const steps: string[] = []
    let blurs = 0
    let land = () => {}
    const sent = new Promise<void>((done) => (land = done))
    const page = {
      evaluate: async (fn: (arg: unknown) => unknown, arg: unknown) => {
        const step = String(fn)
        if (step.includes("__uiChecksOpened.run !== run")) {
          steps.push("blur")
          vi.stubGlobal("window", { __uiChecksOpened: marker })
          vi.stubGlobal("document", { activeElement: { blur: () => blurs++ } })
          try { fn(arg) } finally { vi.unstubAllGlobals() }
          return undefined
        }
        if (step.includes("if (w.__uiChecksOpened) return null")) {
          steps.push("open")
          if (steps.filter((x) => x === "open").length > 1) throw new Error("the next check began")
          return 0
        }
        return undefined
      },
      keyboard: { press: () => sent },
    } as never
    vi.useFakeTimers()
    try {
      const failed = failure(checkFocusIndicators(page))
      await vi.advanceTimersByTimeAsync(11_000)
      expect((await failed).message).toMatch(/did not answer within 10 seconds/)
    } finally {
      vi.useRealTimers()
    }
    return { page, steps, land, blurs: () => blurs }
  }

  test("a key press that lands after the check gave up is followed by a blur", async () => {
    const { steps, land, blurs } = await latePress(undefined)
    // The failed walk's own clean-up blurred once; nothing more until the press lands.
    expect([steps, blurs()]).toEqual([["open", "blur"], 1])
    land()
    await vi.waitFor(() => expect(blurs()).toBe(2))
  })

  test("that blur does nothing while another check is on the page", async () => {
    const { steps, land, blurs } = await latePress({ run: "another" })
    land()
    await vi.waitFor(() => expect(steps).toEqual(["open", "blur", "blur"]))
    expect(blurs()).toBe(0)
  })

  test("the next check on the page waits for that press and its blur", async () => {
    const { page, steps, land } = await latePress(undefined)
    const next = failure(checkFocusIndicators(page))
    await new Promise((done) => setTimeout(done, 20))
    expect(steps).toEqual(["open", "blur"])
    land()
    expect((await next).message).toBe("the next check began")
    expect(steps).toEqual(["open", "blur", "blur", "open"])
  })

  test("a clean-up that succeeds adds nothing to the error", async () => {
    const page = fake(async (step) => {
      if (step.includes("const SELECTOR")) throw new Error("setup broke")
      return step.includes("if (w.__uiChecksOpened) return null") ? 0 : undefined
    })
    const error = await failure(checkInteractionStates(page))
    expect(error.message).toBe("setup broke")
    expect(error.cleanupErrors).toBeUndefined()
  })
})
