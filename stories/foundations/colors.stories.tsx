import type { Meta, StoryObj } from "@storybook/react-vite"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

// The Ember Glass roles, rendered from the live tokens. Switch the theme in the toolbar to see light.
const meta = {
  title: "Foundations/Colors",
  // These stories show the surfaces themselves.
  parameters: { surface: "none" },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const ROLES: { name: string; className: string; use: string }[] = [
  { name: "background", className: "bg-background", use: "Page ground" },
  { name: "foreground", className: "bg-foreground", use: "Text" },
  { name: "muted-foreground", className: "bg-muted-foreground", use: "Secondary text" },
  { name: "primary", className: "bg-primary", use: "Primary actions, on state" },
  { name: "brand-text", className: "bg-brand-text", use: "Accent text and icons" },
  { name: "signal", className: "bg-signal", use: "Live, success, focus" },
  { name: "warning", className: "bg-warning", use: "Needs attention" },
  { name: "destructive", className: "bg-destructive", use: "Errors, destructive actions" },
  { name: "input", className: "bg-input", use: "Control edges (3:1)" },
  { name: "popover", className: "bg-popover", use: "Opaque elevated surface" },
]

export const Roles: Story = {
  render: () => (
    <Card className="w-[560px]">
      <CardHeader>
        <CardTitle>Ember Glass roles</CardTitle>
        <CardDescription>Every text role holds 4.5:1, and every control edge 3:1, on glass over the brightest glow.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0">
          {ROLES.map((role) => (
            <li key={role.name} className="flex items-center gap-3">
              <span aria-hidden="true" className={`size-9 shrink-0 rounded-lg border border-glass-border ${role.className}`} />
              <span className="flex flex-col">
                <span className="font-mono text-xs">{role.name}</span>
                <span className="text-xs text-muted-foreground">{role.use}</span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  ),
}

export const Glass: Story = {
  render: () => (
    <div className="grid w-[640px] grid-cols-2 gap-4">
      <div className="glass rounded-2xl p-5">
        <p className="m-0 font-semibold">glass</p>
        <p className="m-0 text-sm text-muted-foreground">Frosted panel. Opaque under reduced transparency, more contrast or forced colours.</p>
      </div>
      <div className="glass rounded-2xl p-5">
        <div className="glass-inset rounded-xl p-4">
          <p className="m-0 font-semibold">glass-inset</p>
          <p className="m-0 text-sm text-muted-foreground">Recessed surface for grouped rows.</p>
        </div>
      </div>
    </div>
  ),
}

// The data-visualisation roles. Literal class names, so Tailwind finds each one.
const SERIES = [
  { name: "series-1", className: "bg-series-1", shape: "circle, solid line" },
  { name: "series-2", className: "bg-series-2", shape: "square, dashed line" },
  { name: "series-3", className: "bg-series-3", shape: "diamond, dotted line" },
  { name: "series-4", className: "bg-series-4", shape: "triangle, dash-dot line" },
  { name: "series-5", className: "bg-series-5", shape: "cross, long-dash line" },
  { name: "series-6", className: "bg-series-6", shape: "ring, short-dash line" },
]
const RAMP = ["bg-ramp-1", "bg-ramp-2", "bg-ramp-3", "bg-ramp-4", "bg-ramp-5"]

export const DataVisualisation: Story = {
  render: () => (
    <Card className="w-[560px] max-w-full">
      <CardHeader>
        <CardTitle>Data visualisation roles</CardTitle>
        <CardDescription>
          Six ordered series, a sequential ramp, a diverging pair and a gridline. Use them in this order, give each series a marker or
          line style of its own and name it at the end of its line: see Patterns/Chart.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0">
          {SERIES.map((role) => (
            <li key={role.name} className="flex items-center gap-3">
              <span aria-hidden="true" className={`size-9 shrink-0 rounded-lg border border-glass-border ${role.className}`} />
              <span className="flex flex-col">
                <span className="font-mono text-xs">{role.name}</span>
                <span className="text-xs text-muted-foreground">{role.shape}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2">
          <span className="font-mono text-xs">ramp-1 … ramp-5: low to high</span>
          <div aria-hidden="true" className="flex overflow-hidden rounded-lg border border-glass-border">
            {RAMP.map((className) => (
              <span key={className} className={`h-9 flex-1 ${className}`} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-mono text-xs">diverge-low, diverge-high, gridline</span>
          <div aria-hidden="true" className="flex items-center gap-2">
            <span className="size-9 rounded-lg border border-glass-border bg-diverge-low" />
            <span className="h-px flex-1 bg-gridline" />
            <span className="size-9 rounded-lg border border-glass-border bg-diverge-high" />
          </div>
        </div>
      </CardContent>
    </Card>
  ),
}
