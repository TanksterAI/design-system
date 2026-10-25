import path from "node:path"

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"

const dirname = import.meta.dirname

// The story tests render every story in real Chromium and fail on any axe accessibility violation
// (parameters.a11y.test = "error" in .storybook/preview.tsx) or failed play function.
function storyProject(
  name: string,
  contextOptions: { colorScheme: "dark" | "light"; contrast?: "more"; forcedColors?: "active" },
) {
  return {
    extends: true,
    plugins: [storybookTest({ configDir: path.join(dirname, ".storybook") })],
    test: {
      name,
      browser: {
        enabled: true,
        headless: true,
        // CHROMIUM_PATH points at a local Chromium when Playwright's own build is not installed.
        provider: playwright({
          launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
          contextOptions,
        }),
        instances: [{ browser: "chromium" as const }],
      },
    },
  }
}

// One config for Storybook (which merges it), the unit tests and the story tests.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(dirname, "src") },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["test/**/*.test.{ts,tsx}"],
          environment: "node",
        },
      },
      // Every story, in dark and light, and again with prefers-contrast: more. Under more contrast the
      // glass turns opaque, so axe can measure every text pair (over live glass it can only mark them
      // "needs review"; test/contrast.test.ts covers glass itself).
      storyProject("stories-dark", { colorScheme: "dark" }),
      storyProject("stories-light", { colorScheme: "light" }),
      storyProject("stories-dark-solid", { colorScheme: "dark", contrast: "more" }),
      storyProject("stories-light-solid", { colorScheme: "light", contrast: "more" }),
      // And under forced colours (Windows High Contrast), where the system repaints every colour.
      storyProject("stories-forced", { colorScheme: "dark", forcedColors: "active" }),
    ],
  },
})
