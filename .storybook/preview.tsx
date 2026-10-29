import type { Preview } from "@storybook/react-vite"
import { withThemeByClassName } from "@storybook/addon-themes"

// The published stylesheet itself, compiled by `npm run build`: stories look exactly as products will.
import "@tanksterai/css/fonts.css"
import "@tanksterai/css/tankster.css"

import { AmbientBackdrop } from "../packages/react/src/components/tankster/ambient-backdrop"

const preview: Preview = {
  parameters: {
    layout: "fullscreen",
    backgrounds: { disable: true },
    controls: { matchers: { color: /(background|color)$/i } },
    // Every story is an accessibility test: an axe violation fails the story tests.
    a11y: { test: "error" },
  },
  decorators: [
    // Every story sits on the ambient glow, so glass is judged where it will really be used. Text and
    // controls never sit on the bare glow (the contrast contract does not allow it), so each story is
    // placed on a glass panel unless it brings its own surface: `parameters: { surface: "none" }`.
    (Story, { parameters }) => (
      <div className="relative isolate flex min-h-dvh items-center justify-center p-10">
        <AmbientBackdrop />
        {parameters.surface === "none" ? (
          <Story />
        ) : (
          <div className="glass rounded-2xl p-6">
            <Story />
          </div>
        )}
      </div>
    ),
    // "System" follows the OS like the products do; the other two force a theme.
    withThemeByClassName({
      themes: { system: "theme-system", dark: "dark", light: "light" },
      defaultTheme: "system",
      parentSelector: "html",
    }),
  ],
}

export default preview
