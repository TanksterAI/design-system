---
"@tanksterai/tokens": minor
"@tanksterai/css": minor
"@tanksterai/react": minor
---

Add the data-visualisation palette to Ember Glass, in both themes. Six ordered categorical roles (`series-1` … `series-6`: equal lightness band, spaced hue, ordered so neighbours stay apart under colour-vision deficiency), a five-step sequential ramp (`ramp-1` … `ramp-5`, weakest to strongest against the surface), a diverging pair (`diverge-low`, `diverge-high`) and a `gridline` role, each with Tailwind utilities (`fill-series-1`, `stroke-gridline`, `bg-ramp-3`). `Patterns/Chart` shows a line chart and a bar chart in plain SVG with direct labels, a line style and marker per series, a one-sentence summary and a table alternative. Each series, ramp step and diverging end reaches 3:1 as a graphic on glass, glass-inset, popover and the background; each series reaches 4.5:1 as label text; the gridline has its own 1.5:1 floor and is quieter than every series, so it is not held to 3:1; neighbouring series are at least 0.06 apart in OKLab for normal vision and for simulated protanopia, deuteranopia and tritanopia. Additive: `chart-1` … `chart-5` are unchanged. The chart recipes carry `{{chart-id}}` where a chart's id goes; give each copy its own.
