// Products render these components on the server (front-door pages, under a nonce-only CSP with no
// hydration), so the server markup itself must be complete: no inline styles from the components
// or from their dependencies, and every control named and operable without JavaScript.
import { renderToString } from "react-dom/server"
import { describe, expect, test } from "vitest"

import * as ui from "../src/index"

const { Alert, AlertDescription, AlertTitle, AmbientBackdrop, Badge, Button, Card, CardAction, CardContent, CardDescription } = ui
const { CardFooter, CardHeader, CardTitle } = ui
const { CodeDisplay, FactItem, FactList, Input, Kbd, Label, Mark, Separator, SettingGroup, SettingRow, Skeleton, Spinner } = ui
const { StatusIndicator, Switch } = ui

const EVERY_COMPONENT = (
  <main>
    <AmbientBackdrop />
    <Card>
      <CardHeader>
        <CardTitle>Title</CardTitle>
        <CardDescription>Description</CardDescription>
        <CardAction>Action</CardAction>
      </CardHeader>
      <CardContent>
        <Alert variant="warning">
          <AlertTitle>Alert</AlertTitle>
          <AlertDescription>Detail</AlertDescription>
        </Alert>
        <Badge variant="signal">Ready</Badge>
        <Button type="submit" name="decision" value="approve">
          Allow
        </Button>
        <CodeDisplay code="K7QM4R2X" />
        <FactList>
          <FactItem title="Fact" tone="warning">
            Detail
          </FactItem>
        </FactList>
        <Label htmlFor="i">Name</Label>
        <Input id="i" />
        <Kbd>K</Kbd>
        <Mark title="Tankster AI" />
        <Separator />
        <SettingGroup>
          <SettingRow label="Relay" description="Pauses reading" defaultChecked name="relay" />
        </SettingGroup>
        <Skeleton />
        <Spinner />
        <StatusIndicator tone="live" title="Online" />
        <Label>
          <Switch name="plain" /> Plain switch
        </Label>
      </CardContent>
      <CardFooter>Footer</CardFooter>
    </Card>
  </main>
)

/** The attributes of the first tag matching `pattern`, in any order. */
function attributes(html: string, pattern: RegExp): Record<string, string> {
  const tag = pattern.exec(html)?.[0] ?? ""
  return Object.fromEntries(Array.from(tag.matchAll(/([\w-]+)(?:="([^"]*)")?/g)).slice(1).map((m) => [m[1], m[2] ?? ""]))
}

/** The text of the element with this id. */
function textOf(html: string, id: string): string | undefined {
  return new RegExp(`<[^>]*\\bid="${id}"[^>]*>([^<]*)<`).exec(html)?.[1]
}

describe("server rendering", () => {
  const html = renderToString(EVERY_COMPONENT)

  test("covers every exported component", () => {
    const rendered = new Set(
      Object.entries(ui)
        .filter(([name, value]) => typeof value === "function" && /^[A-Z]/.test(name))
        .map(([name]) => name),
    )
    const used = new Set(Array.from(EVERY_COMPONENT_SOURCE.matchAll(/<([A-Z]\w+)/g), (m) => m[1]))
    for (const name of rendered) expect(used.has(name), `${name} is exported but not rendered here`).toBe(true)
  })

  test("emits no inline styles", () => {
    expect(html).not.toMatch(/\sstyle="/)
  })

  test("SettingRow is a named, described, submittable switch without JavaScript", () => {
    const input = attributes(html, /<input[^>]*name="relay"[^>]*>/)
    expect(input.type).toBe("checkbox")
    expect(input.role).toBe("switch")
    expect(input).toHaveProperty("checked")
    expect(textOf(html, input["aria-labelledby"])).toBe("Relay")
    expect(textOf(html, input["aria-describedby"])).toBe("Pauses reading")
  })

  test("submit buttons keep their name and value", () => {
    const button = attributes(html, /<button[^>]*name="decision"[^>]*>/)
    expect(button).toMatchObject({ type: "submit", name: "decision", value: "approve" })
  })
})

// The JSX above as text, so the coverage test can see which components it renders.
const EVERY_COMPONENT_SOURCE = (await import("node:fs")).readFileSync(new URL(import.meta.url), "utf8")
