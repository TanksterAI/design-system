---
"@tanksterai/css": minor
"@tanksterai/react": minor
---

`Segmented` and `Tabs`, with an indicator that slides to the chosen option.

- `Segmented` and `SegmentedOption`: a choice between a few options on native radio buttons, so it renders the same on the server, works without JavaScript, submits with its form and is read as a radio group. `legend` names the group.
- `Tabs`, `TabsList`, `TabsTrigger` and `TabsContent`: one panel of several. The first tab (or `defaultValue`) is chosen when the page is rendered, so its panel is there before any script runs. Arrow keys, Home and End move between tabs.
- The indicator is one element that CSS anchors to the chosen option (`data-spark-scope`, `data-slot="spark"`), so there is no inline style. Browsers without anchor positioning fill the chosen option itself; nothing moves under reduced motion; forced colours use Highlight.
