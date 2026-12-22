// Visual regression: a screenshot of every story, rendered exactly as Storybook shows it (the preview's
// decorators, the built stylesheet and the built components), in the theme this project runs in,
// compared with the committed baselines in __screenshots__/. Motion is reduced, so every frame is the
// final one. Baselines are only ever written by the update-baselines workflow, in CI's pinned
// Playwright container: pixels from any other machine would not match.
import { composeStories, setProjectAnnotations } from "@storybook/react-vite"
import { afterEach, beforeAll, expect, test } from "vitest"
import { page } from "vitest/browser"

import * as preview from "../../.storybook/preview"

const MODULES = {
  ...import.meta.glob("../../packages/react/src/**/*.stories.tsx", { eager: true }),
  ...import.meta.glob("../../stories/**/*.stories.tsx", { eager: true }),
} as Record<string, Parameters<typeof composeStories>[0]>

type Runnable = { id: string; run: (context?: { canvasElement?: HTMLElement }) => Promise<void> }

const annotations = setProjectAnnotations([preview])
beforeAll(annotations.beforeAll)

const stories = Object.values(MODULES).flatMap((mod) => Object.values(composeStories(mod)) as unknown as Runnable[])

afterEach(() => {
  document.body.innerHTML = ""
})

test("every story is screenshotted", () => {
  expect(stories.length).toBeGreaterThan(30)
})

test.each(stories.map((s) => [s.id, s] as const))("%s looks as approved", async (id, Story) => {
  const canvasElement = document.createElement("div")
  canvasElement.id = "storybook-root"
  // A play function may leave out a round trip that ends where it began (see the chart stories).
  canvasElement.dataset.screenshot = ""
  document.body.append(canvasElement)
  // Renders and runs the play function, so open states (the open dialog) are captured too.
  await Story.run({ canvasElement })
  await document.fonts.ready
  const theme = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"
  await expect.element(page.elementLocator(document.body)).toMatchScreenshot(`${id}--${theme}`)
})
