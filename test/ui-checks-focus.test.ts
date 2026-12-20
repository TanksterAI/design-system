// checkFocusIndicators against real pages in Chromium: a 40% ring fails, a full ring passes, a control with
// no indicator fails, a field whose border turns opaque on focus passes, and a ring that is always there does
// not count. Uses Playwright's own Chromium, or CHROMIUM_PATH; with neither the suite is skipped (CI's
// browser projects cover the rest). No screenshots, so no baselines.
import { existsSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { chromium, type Browser, type Page } from "playwright"

const { checkFocusIndicators } = await import("../packages/css/dist/ui-checks.mjs")

const executablePath = process.env.CHROMIUM_PATH
const available = executablePath ? existsSync(executablePath) : existsSync(chromium.executablePath())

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

  test("a page with no reachable Tab stop is reported, not passed", async () => {
    expect(await run("", "<p>Nothing to focus here.</p>")).toEqual([expect.stringMatching(/no focusable control was reached by Tab/)])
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
})
