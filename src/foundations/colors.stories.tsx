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
