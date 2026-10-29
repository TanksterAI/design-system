import { addons } from "storybook/manager-api"
import { create } from "storybook/theming"

import css from "../packages/css/package.json"

// The version every product sees in --tankster-ui-version, in Storybook's header.
addons.setConfig({
  theme: create({
    base: "dark",
    brandTitle: `Tankster UI · Ember Glass ${css.version}`,
    brandTarget: "_self",
  }),
})
