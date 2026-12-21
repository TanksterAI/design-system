// checkInteractionStates against real pages in Chromium: a control with no hover change fails, one with a
// hover and press change passes, text fields and `data-hover-exempt` are exempt, disabled controls must be
// marked inactive and must not trap focus, and clicks are cancelled while it runs. Uses Playwright's own
// Chromium, or CHROMIUM_PATH; with neither the suite is skipped. No screenshots, so no baselines.
import { existsSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { chromium, type Browser, type Page } from "playwright"

const { checkInteractionStates, HOVER_EXEMPT } = await import("../packages/css/dist/ui-checks.mjs")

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

  test("a control that changes on hover and on press passes", async () => {
    expect(await run(GOOD, "<button>Go</button><a href=#x>Link</a>", undefined)).toEqual([expect.stringMatching(/a "Link": no visible change on hover/)]) // the browser itself reddens an active link
    expect(await run(GOOD + "a:hover{color:red}a:active{color:blue}", "<button>Go</button><a href=#x>Link</a>")).toEqual([])
  })

  test("a control with no hover change fails, and so does one with no press change", async () => {
    expect(await run("button{background:#ddd}", "<button>Go</button>")).toEqual([expect.stringMatching(/no visible change on hover/), expect.stringMatching(/no visible change on press/)])
    expect(await run("button{background:#ddd}button:hover{background:#bbb}", "<button>Go</button>")).toEqual([expect.stringMatching(/button "Go": no visible change on press/)])
  })

  test("each listed property counts: shadow, outline, border, transform", async () => {
    for (const hover of ["box-shadow:0 0 0 2px #00f", "outline:2px solid #00f", "border-color:#f00", "transform:scale(1.1)"]) {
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
    expect(await run("", "<input type=text><textarea></textarea><input type=range><input type=color><button data-hover-exempt>Go</button>")).toEqual([])
    // A native select is not exempt: its look must change like any other control.
    expect(await run("", "<select><option>a</option></select>")).toEqual([expect.stringMatching(/select "a": no visible change on hover/), expect.stringMatching(/no visible change on press/)])
    expect(await run("", "<button class=quiet>Go</button>")).toHaveLength(2)
    expect(await run("", "<button class=quiet>Go</button>", { hoverExempt: [".quiet"] })).toEqual([])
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
    expect(await run("button:disabled{opacity:.5;cursor:not-allowed}", "<button disabled>Go</button>")).toEqual([])
    expect(await run("button[aria-disabled=true]{cursor:not-allowed}", "<button aria-disabled=true>Go</button>")).toEqual([])
    expect(await run("[aria-disabled=true]{pointer-events:none}", "<a href=#x aria-disabled=true>Go</a>")).toEqual([])
  })

  test("an aria-disabled control that traps focus fails; a native disabled one cannot", async () => {
    const trap = "<button aria-disabled=true id=t>Stuck</button><script>document.getElementById('t').addEventListener('keydown',e=>{if(e.key==='Tab')e.preventDefault()})</script>"
    expect(await run("button{opacity:.5}", trap)).toEqual([expect.stringMatching(/focus is trapped on a disabled control/)])
    expect(await run("button{opacity:.5}", "<button aria-disabled=true>Go</button><button disabled>Gone</button>")).toEqual([])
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
    expect(await run("fieldset:disabled{opacity:.5}", "<fieldset disabled><button>Go</button></fieldset>")).toEqual([])
    expect(await run("", "<fieldset disabled><button>Go</button></fieldset>")).toEqual([expect.stringMatching(/not marked inactive/)])
  })

  test("maxControls ends the walk and says so; it must be a positive integer", async () => {
    const body = Array.from({ length: 4 }, (_, i) => `<button>${i}</button>`).join("")
    const out = await run(GOOD, body, { maxControls: 2 })
    expect(out).toEqual([expect.stringMatching(/stopped after 2 controls/)])
    await expect(run("", body, { maxControls: 0 })).rejects.toThrow(/positive integer/)
  })
})
