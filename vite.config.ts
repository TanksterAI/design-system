import path from "node:path"

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin"
import react from "@vitejs/plugin-react"
import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"

import { builtReact } from "./scripts/built-react.mjs"

const dirname = import.meta.dirname

// `#trusted-events` (see stories/support/trusted-events.ts): Playwright-driven input in the Vitest
// browser projects that run play functions, null everywhere else (Storybook's UI, server rendering).
const TRUSTED = { "#trusted-events": path.join(dirname, "stories/support/trusted-events.vitest.ts") }
const UNTRUSTED = { "#trusted-events": path.join(dirname, "stories/support/trusted-events.ts") }

type Mode = { colorScheme: "dark" | "light"; contrast?: "more"; forcedColors?: "active"; reducedMotion?: "reduce" }

// The six display modes every story and every HTML recipe is checked in: dark, light, both again
// with prefers-contrast: more (where glass is opaque, so axe can measure every text pair; over live
// glass it can only mark them "needs review", and test/contrast.test.ts covers glass itself), and
// forced colours (Windows High Contrast) in each theme, where the system repaints every colour.
const MODES: [string, Mode][] = [
  ["dark", { colorScheme: "dark" }],
  ["light", { colorScheme: "light" }],
  ["dark-solid", { colorScheme: "dark", contrast: "more" }],
  ["light-solid", { colorScheme: "light", contrast: "more" }],
  ["forced", { colorScheme: "dark", forcedColors: "active" }],
  // Forced colours on the light theme too: the primary button's text and fill were only ever checked in dark.
  ["forced-light", { colorScheme: "light", forcedColors: "active" }],
]

function browser(contextOptions: Mode) {
  return {
    enabled: true,
    headless: true,
    // CHROMIUM_PATH points at a local Chromium when Playwright's own build is not installed.
    provider: playwright({
      launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
      contextOptions,
    }),
    instances: [{ browser: "chromium" as const, viewport: { width: 1024, height: 768 } }],
  }
}

// Every story in Chromium, failing on any axe violation (parameters.a11y.test = "error" in
// .storybook/preview.tsx) or failed play function.
function storyProject(name: string, mode: Mode) {
  return {
    extends: true,
    plugins: [storybookTest({ configDir: path.join(dirname, ".storybook") })],
    resolve: { alias: TRUSTED },
    test: { name: `stories-${name}`, browser: browser(mode) },
  }
}

// Every HTML recipe in @tanksterai/css, styled only by the compiled stylesheet, through axe; and what
// the compiled stylesheet alone must do in every mode: Chrome's extension pages, the cursors on every
// control, and a form that is submitting.
const STYLESHEET_TESTS = [
  "test/browser/recipes.browser.test.ts",
  "test/browser/extension-pages.browser.test.ts",
  "test/browser/affordances.browser.test.ts",
  "test/browser/pending.browser.test.ts",
]
function recipeProject(name: string, mode: Mode) {
  return {
    extends: true,
    test: { name: `recipes-${name}`, include: STYLESHEET_TESTS, browser: browser(mode) },
  }
}

// A screenshot of every story, compared with the committed baselines. Motion is reduced so every
// frame is the final one. Baselines are written only by the update-baselines workflow, in CI's
// pinned Playwright container, never on a laptop.
function visualProject(scheme: "dark" | "light") {
  return {
    extends: true,
    resolve: { alias: TRUSTED },
    test: {
      name: `visual-${scheme}`,
      include: ["test/browser/visual.browser.test.tsx"],
      browser: {
        ...browser({ colorScheme: scheme, reducedMotion: "reduce" }),
        expect: { toMatchScreenshot: { comparatorName: "pixelmatch" as const, comparatorOptions: { threshold: 0.1, allowedMismatchedPixelRatio: 0.001 } } },
      },
    },
  }
}

// One config for Storybook (which merges it), the unit gates and the browser gates. Every test runs
// on the BUILT packages: under Vitest, builtReact() points the stories' component imports at
// packages/react/dist, and the stylesheet is always packages/css/dist/tankster.css. Run `npm run
// build` first. Storybook itself reads the component sources, so its docs keep their prop tables.
const UI_CHECKS_TESTS = ["test/ui-checks-focus.test.ts", "test/ui-checks-states.test.ts", "test/ui-checks-recipes.test.ts", "test/forced-colours.test.ts", "test/density.test.ts", "test/backdrop.test.ts"]

export default defineConfig({
  plugins: [process.env.VITEST ? builtReact() : null, react()],
  resolve: {
    alias: { "@": path.resolve(dirname, "packages/react/src"), ...(process.env.VITEST ? {} : UNTRUSTED) },
  },
  test: {
    projects: [
      {
        extends: true,
        resolve: { alias: UNTRUSTED },
        test: {
          name: "unit",
          include: ["test/**/*.test.{ts,tsx}"],
          exclude: ["test/browser/**", ...UI_CHECKS_TESTS],
          environment: "node",
          // The names test reads every committed and packed file, the logo kit among them: about 45 s on a CI runner.
          testTimeout: 180_000,
        },
      },
      {
        // Node tests that drive Chromium through Playwright directly. They run only where Chromium is
        // installed (the Playwright job), so the unit job excludes them.
        extends: true,
        resolve: { alias: UNTRUSTED },
        test: { name: "ui-checks", include: UI_CHECKS_TESTS, environment: "node" },
      },
      ...MODES.map(([name, mode]) => storyProject(name, mode)),
      ...MODES.map(([name, mode]) => recipeProject(name, mode)),
      visualProject("dark"),
      visualProject("light"),
    ],
  },
})
