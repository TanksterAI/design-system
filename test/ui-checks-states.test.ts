// checkInteractionStates against real pages in Chromium: a control with no hover change fails, one with a
// hover and press change passes, text fields and `data-hover-exempt` are exempt, disabled controls must be
// marked inactive and must not trap focus, and clicks are cancelled while it runs. Uses Playwright's own
// Chromium, or CHROMIUM_PATH; with neither the suite is skipped. No screenshots, so no baselines.
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { chromium, type Browser, type Page } from "playwright"

const { checkFocusIndicators, checkInteractionStates, guardInteractions, HOVER_EXEMPT } = await import("../packages/css/dist/ui-checks.mjs")

const executablePath = process.env.CHROMIUM_PATH
const available = executablePath ? existsSync(executablePath) : existsSync(chromium.executablePath())
// CI has no Chromium in the unit job: a missing browser there is a failure, never a silent skip.
if (!available && process.env.CI) throw new Error("ui-checks-states: Chromium is missing and CI is set; install it (npx playwright install chromium) or set CHROMIUM_PATH")

const doc = (css: string, body: string) => `<!doctype html><style>body{background:#fff;margin:20px}button,input,a,select,textarea{margin:12px;display:block;font:16px sans-serif}${css}</style>${body}`
const GOOD = "button{background:#ddd}button:hover{background:#bbb}button:active{background:#888}"

describe.skipIf(!available)("checkInteractionStates in Chromium", { timeout: 30_000 }, () => {
  let browser: Browser
  beforeAll(async () => {
    browser = await chromium.launch(executablePath ? { executablePath } : {})
  })
  afterAll(async () => {
    await browser?.close()
  })
  const run = async (css: string, body: string, options?: { hoverExempt?: string[]; maxControls?: number }, after?: (p: Page) => Promise<void>) => {
    const p = await browser.newPage()
    try {
      await p.setContent(doc(css, body))
      const out = await checkInteractionStates(p as never, options)
      await after?.(p)
      return out
    } finally {
      await p.close()
    }
  }

  const IDLE = "only exempt or disabled controls were found: no hover or press was measured"

  test("a control that changes on hover and on press passes", async () => {
    expect(await run(GOOD, "<button>Go</button><a href=#x>Link</a>", undefined)).toEqual([expect.stringMatching(/a "Link": no visible change on hover/)]) // the browser itself reddens an active link
    expect(await run(GOOD + "a:hover{color:red}a:active{color:blue}", "<button>Go</button><a href=#x>Link</a>")).toEqual([])
  })

  test("a control with no hover change fails, and so does one with no press change", async () => {
    expect(await run("button{background:#ddd}", "<button>Go</button>")).toEqual([expect.stringMatching(/no visible change on hover/), expect.stringMatching(/no visible change on press/)])
    expect(await run("button{background:#ddd}button:hover{background:#bbb}", "<button>Go</button>")).toEqual([expect.stringMatching(/button "Go": no visible change on press/)])
  })

  test("each listed property counts: shadow, outline, border, transform", async () => {
    for (const hover of ["box-shadow:0 0 0 2px #00f", "outline:2px solid #00f", "border-color:#f00", "transform:scale(1.1)", "scale:1.1", "translate:0 2px", "rotate:5deg"]) {
      expect(await run(`button{border:2px solid #999}button:hover{${hover}}button:active{${hover};background:#ccc}`, "<button>Go</button>"), hover).toEqual([])
    }
  })

  test("a barely different colour is not a visible change", async () => {
    expect(await run("button{background:#dddddd}button:hover{background:#dedddd}button:active{background:#dfdddd}", "<button>Go</button>")).toEqual([expect.stringMatching(/hover/), expect.stringMatching(/press/)])
  })

  test("a control styled by its wrapper counts", async () => {
    expect(await run("label{display:block;background:#eee}label:hover{background:#ccc}label:active{background:#aaa}", "<label data-slot=x><button>Go</button></label>")).toEqual([])
  })

  test("text-entry fields and data-hover-exempt controls are exempt; a product can add selectors", async () => {
    expect(HOVER_EXEMPT).toContain("textarea")
    expect(await run("", "<input type=text><textarea></textarea><input type=range><input type=color><button data-hover-exempt>Go</button>")).toEqual([IDLE])
    // A native select is not exempt: its look must change like any other control.
    expect(await run("", "<select><option>a</option></select>")).toEqual([expect.stringMatching(/select "a": no visible change on hover/), expect.stringMatching(/no visible change on press/)])
    expect(await run("", "<button class=quiet>Go</button>")).toHaveLength(2)
    expect(await run("", "<button class=quiet>Go</button>", { hoverExempt: [".quiet"] })).toEqual([IDLE])
  })

  test("a covered control is reported, not skipped", async () => {
    const out = await run(GOOD + ".veil{position:fixed;inset:0;background:transparent}", "<button>Go</button><div class=veil></div>")
    expect(out).toEqual([expect.stringMatching(/could not be hovered, covered by div/)])
  })

  test("clicks are cancelled: nothing is followed, submitted or toggled", async () => {
    let clicks = 0
    const out = await run(
      GOOD + "a:hover{color:red}a:active{color:blue}",
      "<button onclick=\"document.title='clicked'\">Go</button><a href=\"#moved\">Link</a><details><summary>More</summary>x</details>",
      undefined,
      async (p) => {
        clicks = await p.evaluate(() => (document.title === "clicked" ? 1 : 0) + (location.hash ? 1 : 0) + (document.querySelector("details")!.open ? 1 : 0))
        expect(await p.evaluate(() => document.querySelector("[data-ui-checks-state]") === null && document.activeElement === document.body)).toBe(true)
      },
    )
    expect(clicks).toBe(0)
    expect(out.every((l) => /summary/.test(l))).toBe(true)
  })

  test("a disabled control must be marked inactive, and must not show the pointer", async () => {
    expect(await run("button{cursor:pointer}", "<button disabled>Go</button>")).toEqual([expect.stringMatching(/shows the pointer cursor/), expect.stringMatching(/not marked inactive/)])
    expect(await run("button:disabled{opacity:.5;cursor:not-allowed}", "<button disabled>Go</button>")).toEqual([IDLE])
    expect(await run("button[aria-disabled=true]{cursor:not-allowed}", "<button aria-disabled=true>Go</button>")).toEqual([IDLE])
    expect(await run("[aria-disabled=true]{pointer-events:none}", "<a href=#x aria-disabled=true>Go</a>")).toEqual([IDLE])
  })

  test("an aria-disabled control that traps focus fails; a native disabled one cannot", async () => {
    const trap = "<button aria-disabled=true id=t>Stuck</button><script>document.getElementById('t').addEventListener('keydown',e=>{if(e.key==='Tab')e.preventDefault()})</script>"
    expect(await run("button{opacity:.5}", trap)).toEqual([expect.stringMatching(/focus is trapped on a disabled control/)])
    expect(await run("button{opacity:.5}", "<button aria-disabled=true>Go</button><button disabled>Gone</button>")).toEqual([IDLE])
  })

  test("the resting mouse never sits on a control: a control in the top-left corner still reads as unhovered", async () => {
    const out = await run("button{margin:0;position:fixed;left:0;top:0;width:60px;height:30px;background:#ddd}button:hover{background:#bbb}button:active{background:#888}", "<button>Go</button>")
    expect(out).toEqual([])
    // Without hover CSS it still fails, so the corner did not hide a missing change.
    expect(await run("button{margin:0;position:fixed;left:0;top:0;width:60px;height:30px;background:#ddd}", "<button>Go</button>")).toHaveLength(2)
  })

  test("when every candidate resting point is covered, the control is reported, not measured at (0,0)", async () => {
    // A transparent full-screen control is hit at every grid point, so no point is clear of controls.
    const out = await run("button{position:fixed;inset:0;width:100vw;height:100vh;margin:0;background:transparent}", "<button>Go</button>")
    expect(out).toEqual([expect.stringMatching(/button "Go": no clear point to rest the mouse/)])
  })

  test("a smooth-scrolling page is measured where it settles", async () => {
    const out = await run("html{scroll-behavior:smooth}.gap{height:3000px}" + GOOD, "<div class=gap></div><button>Go</button>")
    expect(out).toEqual([])
  })

  test("the focus trap probe leaves no focus behind to bleed into the next control", async () => {
    // The second control has a real hover and press change. If the disabled control's probe left focus
    // inside the group, :focus-within would win over both, so the changes would vanish and the check would fail.
    const css = "button[aria-disabled=true]{opacity:.5}.g:focus-within button.b{background:#999}button.b{background:#ddd}button.b:hover{background:#bbb}button.b:active{background:#555}"
    const out = await run(css, "<div class=g><button aria-disabled=true>Off</button><button class=b>On</button></div>")
    expect(out).toEqual([])
    const after = await (async () => {
      const p = await browser.newPage()
      try {
        await p.setContent(doc("button[aria-disabled=true]{opacity:.5}", "<button aria-disabled=true>Off</button>"))
        await checkInteractionStates(p as never)
        return await p.evaluate(() => document.activeElement === document.body)
      } finally {
        await p.close()
      }
    })()
    expect(after).toBe(true)
  })

  test("OKLCH colours are read, and a change within them counts", async () => {
    expect(await run("button{background:oklch(0.9 0 0)}button:hover{background:oklch(0.8 0 0)}button:active{background:oklch(0.6 0 0)}", "<button>Go</button>")).toEqual([])
    expect(await run("button{background:oklch(0.9 0 0)}button:hover{background:oklch(0.9001 0 0)}button:active{background:oklch(0.9002 0 0)}", "<button>Go</button>")).toEqual([expect.stringMatching(/no visible change on hover/), expect.stringMatching(/no visible change on press/)])
  })

  test("pointer and mouse handlers do not run while it presses, so nothing is activated", async () => {
    let title = "?"
    const out = await run(GOOD, `<button onpointerdown="document.title+='p'" onmousedown="document.title+='m'" onmouseup="document.title+='u'" onpointerup="document.title+='q'">Go</button>`, undefined, async (p) => {
      title = await p.evaluate(() => document.title)
    })
    expect(out).toEqual([])
    expect(title).toBe("")
  })

  test("a hover on an icon inside the control counts as a change to the control", async () => {
    expect(await run("button .i{color:#000}button:hover .i{color:#f00}button:active .i{color:#00f}", "<button><span class=i>*</span>Go</button>")).toEqual([])
  })

  test("a control faded by a disabled fieldset is marked inactive", async () => {
    expect(await run("fieldset:disabled{opacity:.5}", "<fieldset disabled><button>Go</button></fieldset>")).toEqual([IDLE])
    expect(await run("", "<fieldset disabled><button>Go</button></fieldset>")).toEqual([expect.stringMatching(/not marked inactive/)])
  })

  const NEITHER = [expect.stringMatching(/no visible change on hover/), expect.stringMatching(/no visible change on press/)]

  test("a colour nothing is drawn in is not a visible change", async () => {
    for (const [none, prop] of [["outline:none", "outline-color"], ["border:0 solid #000", "border-color"], ["border:3px none #000", "border-color"], ["text-decoration-line:none", "text-decoration-color"]]) {
      expect(await run(`button{${none};background:#ddd}button:hover{${prop}:#f00}button:active{${prop}:#00f}`, "<button>Go</button>"), `${none}; ${prop}`).toEqual(NEITHER)
    }
    // Drawn, the same colours count.
    expect(await run("button{outline:2px solid #000}button:hover{outline-color:#f00}button:active{outline-color:#00f}", "<button>Go</button>")).toEqual([])
    expect(await run("button{text-decoration:underline #000}button:hover{text-decoration-color:#f00}button:active{text-decoration-color:#00f}", "<button>Go</button>")).toEqual([])
  })

  test("a hidden neighbour's change is not seen; one that appears is", async () => {
    for (const hide of ["display:none", "visibility:hidden", "opacity:0"]) {
      expect(await run(`button{background:#ddd}b{${hide}}button:hover+b{background:#f00}button:active+b{background:#00f}`, "<button>Go</button><b>x</b>"), hide).toEqual(NEITHER)
    }
    expect(await run("b{visibility:hidden}button:hover+b{visibility:visible}button:active+b{color:#f00}", "<button>Go</button><b>x</b>")).toEqual([])
  })

  test("elements are compared by identity: a handler that removes or re-renders one neither throws nor hides a missing change", async () => {
    const removesNext = `<button onmouseenter="this.nextElementSibling.tagName==='SPAN'&&this.nextElementSibling.remove()">Go</button><span></span><p style="color:red">Next</p>`
    expect(await run("button{background:#ddd}", removesNext)).toEqual(NEITHER)
    expect(await run(GOOD, removesNext)).toEqual([])
    const rerenders = `<button onmouseenter="this.innerHTML='<i>Go</i>'"><i>Go</i></button>`
    expect(await run("button{background:#ddd}", rerenders)).toEqual(NEITHER)
    expect(await run("button{background:#ddd}button:active{background:#888}", `<button onmouseenter="this.innerHTML='<i>Go</i><b>now</b>'"><i>Go</i></button>`)).toEqual([])
  })

  test("a page where nothing could be checked is reported, not passed", async () => {
    expect(await run("", "<h1>Not found</h1>")).toEqual([expect.stringMatching(/no interactive control was found/)])
    const shadow = `<button>Go</button><div id=host></div><script>host.attachShadow({mode:"open"}).innerHTML="<button>In</button>"</script>`
    expect(await run(GOOD, shadow)).toEqual([expect.stringMatching(/shadow root of div#host were not checked/)])
    expect(await run(GOOD, `<button>Go</button><iframe id=f srcdoc="<button>In</button>"></iframe><iframe srcdoc="<p>Text</p>"></iframe>`)).toEqual([expect.stringMatching(/frame iframe#f were not checked/)])
  })

  test("a focusable region that is not a control is not asked for a change", async () => {
    expect(await run(GOOD, "<button>Go</button><div tabindex=0 role=region aria-label=Table>Rows</div>")).toEqual([])
  })

  test("what a closed disclosure or dialog holds is checked, and both are closed again", async () => {
    const css = `${GOOD}summary:hover{color:#f00}summary:active{color:#00f}#in,#no{background:#ddd!important}`
    const out = await run(css, "<details><summary>More</summary><button id=in>In</button></details><dialog id=d><button id=ok>OK</button><button id=no>No</button></dialog>", undefined, async (p) => {
      expect(await p.evaluate(() => document.querySelector("details")!.open || document.querySelector("dialog")!.open)).toBe(false)
    })
    expect(out).toEqual([
      ...["hover", "press"].map((w) => expect.stringMatching(new RegExp(`^details>button#in "In": no visible change on ${w}`))),
      ...["hover", "press"].map((w) => expect.stringMatching(new RegExp(`^in dialog #d: .*button#no "No": no visible change on ${w}`))),
    ])
  })

  test("a text colour nothing takes is not a visible change; an icon or a mark that takes it is", async () => {
    const css = (rest: string) => `button{appearance:none;border:0;background:#ddd;width:40px;height:30px}button:hover{color:#f00}button:active{color:#00f}${rest}`
    const icon = (fill: string) => `<button aria-label=Go><svg width=20 height=20><path fill="${fill}" d="M0 0h20v20H0z"/></svg></button>`
    expect(await run(css(""), icon("#000"))).toEqual(NEITHER)
    expect(await run(css(""), icon("currentColor"))).toEqual([])
    expect(await run(css(""), icon("none").replace("<path", "<path stroke=currentColor"))).toEqual([])
    // Straight strokes, as in a menu or a minus icon: their boxes have no height, or no width.
    for (const d of ["M2 10H18", "M10 2V18", "M2 2L18 18"]) {
      const straight = (stroke: string) => `<button aria-label=Go><svg width=20 height=20><path fill="none" stroke="${stroke}" stroke-width="2" d="${d}"/></svg></button>`
      expect(await run(css(""), straight("currentColor")), d).toEqual([])
      expect(await run(css(""), straight("#000")), d).toEqual(NEITHER)
      expect(await run(css(""), straight("#000").replace('fill="none"', 'fill="currentColor"')), d).toEqual(NEITHER)
    }
    // Only a shape that is plainly one straight line has no fill to see; any other counts its fill.
    const filled = (shape: string) => `<button aria-label=Go><svg width=20 height=20 fill="currentColor">${shape}</svg></button>`
    for (const shape of ['<path d="M0 0h2v2H0z M18 18h2v2h-2z"/>', '<path d="M2 2L18 18L2 18"/>', '<path d="M2 2 18 18 2 18"/>', '<path d="M2 18Q10 2 18 18"/>', '<path d="M2 2L18 18M2 9h9v9z"/>', '<path d="M2 2 18 18M2 9 9 9 9 18"/>', '<path d="M2e0 2 18 18 2 18"/>', '<path d="M2 2L18 18" style="d:path(\'M2 2H18V18z\')"/>', '<polyline points="2,2 18,2 18,18"/>', '<circle cx=10 cy=10 r=8 />']) expect(await run(css(""), filled(shape)), shape).toEqual([])
    for (const shape of ['<path d="M2 2L18 18"/>', '<path d="m2-2l1.5.5z"/>', '<path d="M2 2 18 18"/>', '<path d="M2e0 2L18 18"/>', '<path d="m2 2 16 16"/>', '<path d="M2,2,18,18"/>', '<path d="M2 2 18 18Z"/>', '<path d="m.2e1+2l1.6E+1 16 z"/>', '<path d="M2 2H18V18z" style="d:path(\'M2 2 18 18\')"/>', '<line x1=2 y1=2 x2=18 y2=18 />', '<polyline points="2,2 18,18"/>', '<path d="M2 10H9H18"/>']) expect(await run(css(""), filled(shape)), shape).toEqual(NEITHER)
    // A background on a shape paints nothing.
    expect(await run("button{background:#ddd}button:hover path{background:#f00}button:active path{background:#00f}", icon("#000"))).toEqual(NEITHER)
    for (const mark of ['content:"+"', 'content:"";display:block;height:9px;background:currentColor']) expect(await run(css(`button::before{${mark}}`), "<button aria-label=Go></button>"), mark).toEqual([])
    expect(await run(css(""), "<button><span style='position:absolute;width:1px;height:1px;overflow:hidden'>Go</span></button>")).toEqual(NEITHER)
  })

  test("a control that another one's handler removes before its turn is reported", async () => {
    expect(await run(GOOD, `<button onmouseenter="document.getElementById('b')?.remove()">A</button><button id=b>B</button>`)).toEqual([expect.stringMatching(/button#b "B": the control was removed before its turn/)])
  })

  test("a frame that hovering puts under the pointer is reported and never pressed", async () => {
    const frame = `<iframe id=f hidden style="position:fixed;inset:0;width:100%;height:60px;border:0" srcdoc="<body onmousedown=&quot;parent.document.title='pressed'&quot;><p>Text</p>"></iframe>`
    const out = await run(GOOD, `<button onmouseenter="document.getElementById('f').hidden=false">Go</button>${frame}`, undefined, async (p) => {
      expect(await p.title()).toBe("")
    })
    expect(out).toEqual([expect.stringMatching(/button "Go": hovering it puts iframe under the pointer, so it was not pressed/)])
  })

  test("a frame inside the control is reported and never pressed", async () => {
    const frame = `<iframe style="border:0;width:100%;height:60px" srcdoc="<body onmousedown=&quot;top.document.title='pressed'&quot;><p>Text</p>"></iframe>`
    const shadow = `<span id=h></span></div><script>h.attachShadow({mode:"open"}).innerHTML=${JSON.stringify(frame)}</script>`
    for (const inside of [`${frame}</div>`, shadow]) {
      const out = await run("div{background:#ddd}div:hover{background:#bbb}div:active{background:#888}", `<div role=button aria-label=Go>${inside}`, undefined, async (p) => {
        expect(await p.title()).toBe("")
      })
      expect(out).toEqual([expect.stringMatching(/hovering it puts iframe under the pointer, so it was not pressed/)])
    }
  })

  test("what a shadow root inside the control draws is part of it; what covers the control is not", async () => {
    const host = `<span id=h></span></button><script>h.attachShadow({mode:"open"}).innerHTML="<span>Go<b> on</b></span>"</script>`
    expect(await run(GOOD, `<button>${host}`)).toEqual([])
    const cover = (body: string) => `<button onmouseenter="c.hidden=false">Go</button><div id=c hidden style="position:fixed;inset:0">${body}</div>`
    expect(await run(GOOD, cover(""))).toEqual([expect.stringMatching(/hovering it puts div under the pointer, so it was not pressed/)])
    expect(await run(GOOD, cover("") + `<script>c.attachShadow({mode:"open"}).innerHTML="<p style='height:100vh'>x</p>"</script>`)).toEqual([expect.stringMatching(/hovering it puts div under the pointer, so it was not pressed/)])
  })

  test("the mouse is released even when the pressed look cannot be read", async () => {
    const p = await browser.newPage()
    try {
      await p.setContent(doc(GOOD, "<button>Go</button>"))
      const events: string[] = []
      const mouse = { move: (x: number, y: number) => p.mouse.move(x, y), down: async () => (events.push("down"), p.mouse.down()), up: async () => (events.push("up"), p.mouse.up()) }
      const evaluate = (fn: never, arg: never) => (events.at(-1) === "down" ? Promise.reject(new Error("navigated away")) : p.evaluate(fn, arg))
      await expect(checkInteractionStates({ evaluate, mouse, keyboard: p.keyboard } as never)).rejects.toThrow("navigated away")
      expect(events).toEqual(["down", "up"])
    } finally {
      await p.close()
    }
  })

  test("a control that hovering removes is never pressed, so what is behind it is not either", async () => {
    const out = await run(`${GOOD}button{position:fixed;left:20px;top:20px;margin:0;z-index:1}iframe{position:fixed;inset:0;width:100%;height:200px;border:0}`, `<button onmouseenter="this.remove()">Go</button><iframe srcdoc="<body onmousedown=&quot;parent.document.title='pressed'&quot;><p>Text</p>"></iframe>`, undefined, async (p) => {
      expect(await p.title()).toBe("")
    })
    expect(out).toEqual([expect.stringMatching(/button "Go": the control was removed or replaced while it was hovered, so it was not pressed/)])
  })

  test("a control that is replaced while it is hovered is reported, not skipped", async () => {
    expect(await run(GOOD, `<button onmouseenter="this.replaceWith(Object.assign(document.createElement('button'),{textContent:'Go'}))">Go</button>`)).toEqual([expect.stringMatching(/button "Go": the control was removed or replaced/)])
  })

  test("guardInteractions stops a press before the page's own capture listener on window", async () => {
    const html = doc(GOOD, `<script>document.title='';for(const n of ['pointerdown','mousedown','mouseup','click'])addEventListener(n,()=>{document.title+=n[0]},true)</script><button>Go</button>`)
    const visit = async (guard: boolean) => {
      const p = await browser.newPage()
      try {
        await p.route("http://guard.test/", (route) => route.fulfill({ contentType: "text/html", body: html }))
        if (guard) await guardInteractions(p)
        await p.goto("http://guard.test/")
        expect(await checkInteractionStates(p as never)).toEqual([])
        const during = await p.title()
        await p.mouse.click(40, 40)
        return { during, after: await p.title() }
      } finally {
        await p.close()
      }
    }
    // Without it the page's listener came first and ran: the limit the documentation states.
    expect((await visit(false)).during).not.toBe("")
    const guarded = await visit(true)
    expect(guarded.during).toBe("")
    // Switched off afterwards: the page works again.
    expect(guarded.after).toBe("pmmc")
  })

  test("a second check on the same page is refused, and the first still cancels every press", async () => {
    const p = await browser.newPage()
    try {
      await p.setContent(doc(GOOD, `<button onclick="document.title='clicked'">Go</button><button>On</button>`))
      const first = checkInteractionStates(p as never)
      await p.waitForSelector("[data-ui-checks-state]", { state: "attached" })
      await expect(checkInteractionStates(p as never)).rejects.toThrow(/one check per page at a time/)
      await expect(checkFocusIndicators(p as never)).rejects.toThrow(/one check per page at a time/)
      expect(await first).toEqual([])
      expect(await p.title()).toBe("")
      // Once it has ended, the next one runs.
      expect(await checkInteractionStates(p as never)).toEqual([])
    } finally {
      await p.close()
    }
  })

  test("a dialog is closed by identity when a handler puts another in front of it", async () => {
    const add = `onmouseenter="document.getElementById('x')||document.body.prepend(Object.assign(document.createElement('dialog'),{id:'x'}))"`
    const out = await run(GOOD, `<button>Go</button><dialog id=d><button ${add}>In</button></dialog><dialog id=e><button id=plain style="background:#ddd">No</button></dialog>`, undefined, async (p) => {
      expect(await p.evaluate(() => [...document.querySelectorAll("dialog")].map((d) => d.id + d.open))).toEqual(["xfalse", "dfalse", "efalse"])
    })
    expect(out).toEqual(["hover", "press"].map((w) => expect.stringMatching(new RegExp(`^in dialog #e: .*button#plain "No": no visible change on ${w}`))))
  })

  test("controls in a frame or shadow root inside another are reported as not checked, at any depth", async () => {
    const shadow = (inner: string) => `<button>Go</button><div id=h></div><script>const r=h.attachShadow({mode:"open"});${inner}</script>`
    const said = [expect.stringMatching(/the controls in the shadow root of div#h were not checked/)]
    expect(await run(GOOD, shadow(`r.innerHTML="<iframe srcdoc='<button>In</button>'></iframe>";`), undefined)).toEqual(said)
    expect(await run(GOOD, shadow(`r.innerHTML="<p></p>";r.firstChild.attachShadow({mode:"open"}).innerHTML="<button>In</button>";`))).toEqual(said)
    expect(await run(GOOD, `<button>Go</button><iframe id=f srcdoc="<iframe srcdoc='<button>In</button>'></iframe>"></iframe>`)).toEqual([expect.stringMatching(/the controls in the frame iframe#f were not checked/)])
    expect(await run(GOOD, shadow(`r.innerHTML="<p>Text</p>";`))).toEqual([])
  })

  test("maxControls ends the walk and says so; it must be a positive integer", async () => {
    const body = Array.from({ length: 4 }, (_, i) => `<button>${i}</button>`).join("")
    const out = await run(GOOD, body, { maxControls: 2 })
    expect(out).toEqual([expect.stringMatching(/stopped after 2 controls/)])
    await expect(run("", body, { maxControls: 0 })).rejects.toThrow(/positive integer/)
  })
})

test("the audit skill describes the exemptions the check has", () => {
  const skill = readFileSync(path.join(import.meta.dirname, "../.claude/skills/ui-states-audit/SKILL.md"), "utf8")
  expect(HOVER_EXEMPT.join(",")).not.toMatch(/\bselect\b/)
  const exempt = /every control; (.*?) are exempt/.exec(skill)?.[1]
  expect(exempt).toBeTruthy()
  expect(exempt).not.toMatch(/\bselect\b/)
})
