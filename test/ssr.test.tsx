// Products render these components on the server (front-door pages, under a nonce-only CSP with no
// hydration), so the server markup itself must be complete: no inline styles from the components
// or from their dependencies, and every control named and operable without JavaScript. This renders
// the BUILT package (packages/react/dist, through its exports), and checks that every HTML recipe in
// the built @tanksterai/css is exactly its story's server output.
import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"

import { composeStories } from "@storybook/react"
import { createElement, type ComponentType } from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, test } from "vitest"

import * as ui from "@tanksterai/react"

import { placeholders, recipeMarkup } from "../scripts/stories.mjs"

const { Alert, AlertDescription, AlertTitle, AmbientBackdrop, Badge, Button, Card, CardAction, CardContent, CardDescription } = ui
const { CardFooter, CardHeader, CardTitle } = ui
const { CodeDisplay, FactItem, FactList, Input, Kbd, Label, Mark, Separator, SettingGroup, SettingRow, Skeleton, Spinner } = ui
const { Segmented, SegmentedOption, Tabs, TabsList, TabsTrigger, TabsContent } = ui
const { StatusIndicator, Switch, Meter, Steps, Step, Field, FieldLabel, FieldDescription, FieldError } = ui
const { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription, DialogClose } = ui
const { Outcome, ActionCard, ActionCardHeader, ActionCardTitle, ActionFacts, ActionFact, AiCheck, ClaimQuote, Evidence, RichText, RiskChip, UncertaintyMeter } = ui
const { AskPanel } = ui
const { Collapsible, CollapsibleTrigger, CollapsibleContent, CodeBlock, KeyValueTable, ShortId, shortenId, AI_CHECK_LABEL } = ui
const { Actions, Stat, StatGroup, Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption } = ui
const { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyContent, EmptyMedia, Timeline, TimelineItem, Sparkline, sparklinePoints } = ui
const { Nav, NavList, NavItem, NavLink, NavInset } = ui
const { FloorGrid, FloorCorner, FloorStation, FloorLine, FloorCell, WorkToken, LineStrip, BudgetRibbon, BudgetItem } = ui
const { Scrubber, CommandBar, Plan, PlanStep, ContextPane } = ui
const { SiteHeader, SiteBrand, SiteNav, SiteNavLink, SiteMenuGroup, SiteMenuLink, SiteFooter, SiteFooterText, SiteFooterLinks, SiteFooterLink } = ui
const { PageHeader, PageEyebrow, PageTitle, PageLede } = ui

const OCID = "ocid1.instance.oc1.uk-london-1.anwgiljrz6zkcfqc4bn3xvp5qmdr7wuyhlk2tqfxnj4y3o2ek2q7a"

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
        <Badge orbit>Waiting</Badge>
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
        <Outcome tone="success" level={1} icon={<svg />} title="Approved">
          It runs once.
        </Outcome>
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
        <Meter value={40} aria-label="Time left" />
        <Steps>
          <Step state="done">One</Step>
          <Step state="current">Two</Step>
          <Step>Three</Step>
          <Step state="failed">Four</Step>
        </Steps>
        <Field invalid>
          <FieldLabel htmlFor="f">Field</FieldLabel>
          <Input id="f" aria-invalid="true" aria-describedby="f-error" />
          <FieldDescription>Help</FieldDescription>
          <FieldError id="f-error">Wrong</FieldError>
        </Field>
        <Button variant="destructive-solid">Delete</Button>
        <Actions justify="end">
          <Button>Save</Button>
          <Button variant="outline">Cancel</Button>
        </Actions>
        <ActionCard aria-labelledby="card-title">
          <ActionCardHeader>
            Oracle Cloud <RiskChip risk="high" />
          </ActionCardHeader>
          <ActionCardTitle id="card-title" level={1}>
            Stop the server oci-runner-1
          </ActionCardTitle>
          <ActionFacts>
            <ActionFact label="Cost" tone="success">
              Free
            </ActionFact>
          </ActionFacts>
        </ActionCard>
        <ClaimQuote label="Claude says why" source="Claude Code">
          It is stuck.
        </ClaimQuote>
        <AskPanel
          heading="Ask about this request"
          exchanges={[{ question: "Which apps?", answer: "The blog." }, { question: "Is it reversible?" }]}
          remaining={1}
          action="/oci-runner/approvals/a1b2"
          answerSource="Claude Code, session 3f2a"
        />
        <AiCheck state="mismatch">Says restart, does terminate.</AiCheck>
        <RichText>
          <p>
            Grants <strong>two</strong> things on <code>x</code>:
          </p>
          <ol>
            <li>One</li>
            <li>Two</li>
          </ol>
        </RichText>
        <Collapsible>
          <CollapsibleTrigger>Request details</CollapsibleTrigger>
          <CollapsibleContent>
            <CodeBlock json={{ id: OCID, n: 1 }} />
            <KeyValueTable caption="Headers" rows={[["if-match", "abc"]]} />
            <ShortId value={OCID} />
          </CollapsibleContent>
        </Collapsible>
        <UncertaintyMeter level="partial">
          <ul>
            <li>Which volumes it detaches</li>
          </ul>
        </UncertaintyMeter>
        <Evidence claim="It detaches a boot volume" field="body.volumeId" value={OCID} />
        <FloorGrid stations={2} aria-label="The floor">
          <FloorCorner />
          <FloorStation name="Verify" meta="2 · oldest 38 min" gate="1 held" agents={["CI runner"]} />
          <FloorStation name="Heal" meta="Not running yet" running={false} />
          <FloorLine name="Software" state="1 held" />
          <FloorCell note="Busy">
            <WorkToken repo="web-app" number="#7" status="38 min" state="held" station="Verify" selected />
          </FloorCell>
          <FloorCell running={false} note="never shown" />
        </FloorGrid>
        <LineStrip segments={["moving", "held", "idle", "off"]} label="Held at Verify" />
        <BudgetRibbon title="Budgets before the wall" wall="KV reads, about 21:00">
          <BudgetItem name="KV reads" state="Amber" value={61} tone="warning" detail="61k of 100k" />
        </BudgetRibbon>
        <ContextPane aria-label="Needs you">
          <CommandBar label="Tell the planner" submitLabel="Make a plan" hint="Every write asks for your passkey." />
          <Plan>
            <PlanStep kind="write" facts="Free">Re-run ci-gate</PlanStep>
            <PlanStep kind="unavailable">Hold new claims</PlanStep>
          </Plan>
          <Scrubber label="Time today" valueText="14:20" defaultValue={80} />
        </ContextPane>
        <Dialog id="confirm">
          <DialogTrigger>Open</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Sure?</DialogTitle>
              <DialogDescription>It cannot be undone.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose>Cancel</DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <StatGroup>
          <Stat label="Earned this month" value="$412.50" change="18% on last month" trend="up" tone="positive" />
          <Stat label="Spent" value="£0" change="the same as last month" />
          <Stat label="Clips" value={0} />
        </StatGroup>
        <Table label="Queue">
          <TableCaption>The queue</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col" sort="descending" sortHref="?sort=age">
                Age
              </TableHead>
              <TableHead scope="col">Name</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>4 min</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>1 item</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <svg />
            </EmptyMedia>
            <EmptyTitle>No campaigns yet</EmptyTitle>
            <EmptyDescription>The factory joins one when it fits your criteria.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button>Change the criteria</Button>
          </EmptyContent>
        </Empty>
        <Timeline>
          <TimelineItem tone="success" status="Joined" time="18:04" dateTime="2026-11-26T18:04:00Z" title="Vyro campaign">
            Inside the standing grant.
          </TimelineItem>
          <TimelineItem tone="danger" status="Refused" time="17:00" dateTime="2026-11-26T17:00:00Z" title="A clip with unshielded music" />
        </Timeline>
        <Sparkline values={[1, 3, 2, 5]} label="Views a day: 1 rising to 5" />
        <Nav aria-label="Main" placement="app">
          <NavList>
            <NavItem>
              <NavLink href="/" current icon={<svg />} badge="3" badgeLabel="waiting">
                Home
              </NavLink>
            </NavItem>
          </NavList>
        </Nav>
        <NavInset />
        <PageHeader>
          <PageEyebrow>About</PageEyebrow>
          <PageTitle>What we build</PageTitle>
          <PageLede>Who we are, in plain words.</PageLede>
        </PageHeader>
        <SiteHeader>
          <SiteBrand href="/">Tankster AI</SiteBrand>
          <SiteNav aria-label="Site">
            <SiteNavLink href="/about" current>
              About
            </SiteNavLink>
            <SiteNavLink href="/products">Products</SiteNavLink>
          </SiteNav>
        </SiteHeader>
        <SiteFooter>
          <SiteFooterText>Registered in England and Wales.</SiteFooterText>
          <SiteFooterLinks>
            <SiteFooterLink href="/privacy">Privacy policy</SiteFooterLink>
          </SiteFooterLinks>
        </SiteFooter>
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

  test("a stat is a term and its details, and a change says its direction in words", () => {
    expect(html).toMatch(/<dl data-slot="stat-group"[^>]*><div data-slot="stat"[^>]*><dt/)
    expect(html).toContain('<span class="sr-only">Up: </span>18% on last month')
    // Without a trend, no direction is claimed: the change says itself.
    expect(html).toMatch(/data-slot="stat-change"[^>]*><span>the same as last month<\/span>/)
    // A value of 0 is shown.
    expect(html).toMatch(/data-slot="stat-value"[^>]*>0<\/dd>/)
  })

  test("a table scrolls inside a named region that takes focus, and keeps its sort state", () => {
    expect(attributes(html, /<div data-slot="table-container"[^>]*>/)).toMatchObject({ role: "region", "aria-label": "Queue", tabindex: "0" })
    expect(html).toMatch(/<th[^>]*aria-sort="descending"[^>]*><a data-slot="table-sort" href="\?sort=age"[^>]*>Age<svg[^>]*aria-hidden="true"/)
    // A column that cannot be sorted claims no sort state.
    const nameHead = /<th data-slot="table-head"[^>]*>Name<\/th>/.exec(html)?.[0] ?? ""
    expect(nameHead).not.toBe("")
    expect(nameHead).not.toContain("aria-sort")
  })

  test("the site menu works without script: a native popover opened by its button, with no style attribute", () => {
    const button = attributes(html, /<button[^>]*data-slot="site-menu-button"[^>]*>/)
    expect(button).toMatchObject({ type: "button", popovertarget: "site-menu" })
    const menu = attributes(html, /<ul[^>]*data-slot="site-menu"[^>]*>/)
    expect(menu).toMatchObject({ id: "site-menu", popover: "auto", role: "list" })
    // The current page says so, and the menu icon is decoration.
    expect(attributes(html, /<a[^>]*data-slot="site-nav-link"[^>]*aria-current="page"[^>]*>/)).toMatchObject({ "aria-current": "page" })
    expect(/<button[^>]*data-slot="site-menu-button"[^>]*><svg[^>]*aria-hidden="true"/.test(html)).toBe(true)
  })

  test("the sheet menu works without script: a modal dialog named by its title, opened and closed by invoker commands", () => {
    const sheet = renderToString(
      <SiteHeader floating>
        <SiteBrand href="/">Tankster AI</SiteBrand>
        <SiteNav
          aria-label="Main"
          menu="sheet"
          sheetBrand={<SiteBrand href="/">Tankster AI</SiteBrand>}
          sheet={
            <SiteMenuGroup id="g" label="What we build">
              <SiteMenuLink href="/products" current about="Every product.">
                Products
              </SiteMenuLink>
            </SiteMenuGroup>
          }
        >
          <SiteNavLink href="/products" look="pill" current>
            Products
          </SiteNavLink>
        </SiteNav>
      </SiteHeader>,
    )
    expect(sheet).not.toMatch(/\sstyle=/)
    expect(attributes(sheet, /<header[^>]*data-slot="site-header"[^>]*>/)).toMatchObject({ "data-floating": "true" })
    expect(attributes(sheet, /<button[^>]*data-slot="site-menu-button"[^>]*>/)).toMatchObject({ type: "button", commandfor: "site-menu", command: "show-modal", "aria-haspopup": "dialog" })
    expect(attributes(sheet, /<dialog[^>]*>/)).toMatchObject({ id: "site-menu", "data-slot": "site-menu", "aria-labelledby": "site-menu-title" })
    expect(sheet).toMatch(/<h2 id="site-menu-title" class="sr-only">Menu<\/h2>/)
    expect(attributes(sheet, /<button[^>]*data-slot="site-menu-close"[^>]*>/)).toMatchObject({ type: "button", commandfor: "site-menu", command: "close" })
    // The group names its list; the current page says so in words in both places.
    expect(sheet).toMatch(/<p id="g-label"[^>]*>What we build<\/p><ul role="list" aria-labelledby="g-label"/)
    expect(attributes(sheet, /<a[^>]*data-slot="site-menu-link"[^>]*>/)).toMatchObject({ "aria-current": "page" })
    expect(attributes(sheet, /<a[^>]*data-slot="site-nav-link"[^>]*>/)).toMatchObject({ "aria-current": "page", "data-look": "pill" })
  })

  test("the empty state's icon is decoration", () => {
    expect(attributes(html, /<div data-slot="empty-icon"[^>]*>/)).toMatchObject({ "aria-hidden": "true" })
  })

  test("a timeline is a list whose entries say their time machine-readably and their state in words", () => {
    expect(html).toMatch(/<ol data-slot="timeline" role="list"/)
    expect(html).toMatch(/<time data-slot="timeline-time" datetime="2026-11-26T18:04:00Z"/i)
    expect(html).toMatch(/data-slot="timeline-status"[^>]*>Joined</)
    expect(html).toMatch(/data-slot="timeline-status"[^>]*>Refused</)
  })

  test("a toned entry shows its state in one word, for everyone", () => {
    const item = (status: string | number | undefined, toneLabel?: string) =>
      renderToString(
        <Timeline>
          {/* @ts-expect-error a toned entry needs a status; a caller without types may still leave it out */}
          <TimelineItem tone="danger" status={status} toneLabel={toneLabel} time="17:00" dateTime="2026-11-26T17:00:00Z" title="A clip" />
        </Timeline>,
      )
    const shown = (out: string) => [...out.matchAll(/data-slot="timeline-status"[^>]*>([^<]*)</g)].map((m) => m[1])
    // Its status is the one word: shown, so read too, and never a second word beside it.
    expect(shown(item("Refused"))).toEqual(["Refused"])
    // A number is not a state word: a toned entry shows its tone's word in its place.
    expect(shown(item(0))).toEqual(["Failed"])
    expect(shown(item(3))).toEqual(["Failed"])
    expect(shown(item("0"))).toEqual(["Failed"]) // digits in a string are no word either
    expect(shown(item("3 waiting"))).toEqual(["3 waiting"])
    // Every tone has its own word.
    for (const [tone, word] of [["success", "Done"], ["warning", "Needs attention"], ["danger", "Failed"], ["live", "Running"]] as const) {
      const out = renderToString(
        <Timeline>
          {/* @ts-expect-error a toned entry needs a status; a caller without types may still leave it out */}
          <TimelineItem tone={tone} time="17:00" dateTime="2026-11-26T17:00:00Z" title="A clip" />
        </Timeline>,
      )
      expect(shown(out), tone).toEqual([word])
    }
    expect(item("Refused")).not.toContain("sr-only")
    // No status (only a caller without types can do that): the tone's word is shown in its place.
    for (const status of [undefined, "", "   "]) expect(shown(item(status)), JSON.stringify(status)).toEqual(["Failed"])
    expect(shown(item(undefined, "Blocked"))).toEqual(["Blocked"])
    expect(shown(item(undefined, "  "))).toEqual(["Failed"]) // a blank label is no label
    // A label is words, like a status: digits alone say nothing about the state.
    expect(shown(item(undefined, "0"))).toEqual(["Failed"])
    expect(shown(item(undefined, " 404 "))).toEqual(["Failed"])
    expect(shown(item(undefined, "Blocked by 2"))).toEqual(["Blocked by 2"])
    // A neutral entry may have no status, and then shows none.
    const neutral = (status?: string | number) =>
      renderToString(
        <Timeline>
          <TimelineItem status={status} time="17:00" dateTime="2026-11-26T17:00:00Z" title="A clip" />
        </Timeline>,
      )
    expect(shown(neutral("Noted"))).toEqual(["Noted"])
    expect(shown(neutral(0))).toEqual(["0"]) // a neutral entry may show a number
    expect(neutral()).not.toContain('data-slot="timeline-status"')
    // A neutral entry has no state, so a toneLabel alone shows nothing.
    const labelled = renderToString(
      <Timeline>
        <TimelineItem toneLabel="Blocked" time="17:00" dateTime="2026-11-26T17:00:00Z" title="A clip" />
      </Timeline>,
    )
    expect(labelled).not.toContain('data-slot="timeline-status"')
    // Not a number to show (NaN, Infinity) is no status; an untyped toneLabel that is not text is no label.
    expect(shown(item(Number.NaN))).toEqual(["Failed"])
    expect(shown(item(Number.POSITIVE_INFINITY))).toEqual(["Failed"])
    // @ts-expect-error a caller without types may pass a toneLabel that is not text
    expect(shown(item(undefined, 5))).toEqual(["Failed"])
  })

  test("the console's components take no style prop: products render under a nonce-only CSP", () => {
    // Checked by the type checker; never rendered.
    const typed = () => (
      <>
        {/* @ts-expect-error no style prop */}
        <Evidence claim="c" field="f" value="v" style={{}} />
        {/* @ts-expect-error no style prop */}
        <FloorGrid stations={3} style={{}} />
        {/* @ts-expect-error no style prop */}
        <WorkToken repo="r" style={{}} />
        {/* @ts-expect-error no style prop */}
        <FloorCell style={{}} />
        {/* @ts-expect-error no style prop */}
        <PlanStep kind="free" style={{}} />
        {/* @ts-expect-error no style prop */}
        <ContextPane style={{}} />
        {/* @ts-expect-error at most 12 stations */}
        <FloorGrid stations={13} />
        {/* @ts-expect-error no style prop */}
        <UncertaintyMeter level="known" style={{}} />
        {/* @ts-expect-error no style prop */}
        <StatGroup style={{}} />
        {/* @ts-expect-error no style prop */}
        <Table label="t" style={{}} />
        {/* @ts-expect-error no style prop */}
        <TableHeader style={{}} />
        {/* @ts-expect-error no style prop */}
        <TableBody style={{}} />
        {/* @ts-expect-error no style prop */}
        <TableFooter style={{}} />
        {/* @ts-expect-error no style prop */}
        <TableRow style={{}} />
        {/* @ts-expect-error no style prop */}
        <TableCell style={{}} />
        {/* @ts-expect-error no style prop */}
        <TableCaption style={{}} />
        {/* @ts-expect-error no style prop */}
        <Empty style={{}} />
        {/* @ts-expect-error no style prop */}
        <EmptyHeader style={{}} />
        {/* @ts-expect-error no style prop */}
        <EmptyMedia style={{}} />
        {/* @ts-expect-error no style prop */}
        <EmptyTitle style={{}} />
        {/* @ts-expect-error no style prop */}
        <EmptyDescription style={{}} />
        {/* @ts-expect-error no style prop */}
        <EmptyContent style={{}} />
        {/* @ts-expect-error no style prop */}
        <Timeline style={{}} />
        {/* @ts-expect-error no style prop */}
        <Nav style={{}} />
        {/* @ts-expect-error no style prop */}
        <NavList style={{}} />
        {/* @ts-expect-error no style prop */}
        <NavItem style={{}} />
        {/* @ts-expect-error no style prop */}
        <NavInset style={{}} />
        {/* @ts-expect-error no style prop */}
        <Stat label="Views" value="3" style={{}} />
        {/* @ts-expect-error no style prop */}
        <TableHead style={{}} />
        {/* @ts-expect-error no style prop */}
        <NavLink href="/" style={{}} />
        {/* @ts-expect-error no style prop */}
        <Sparkline values={[1]} label="x" style={{}} />
        {/* @ts-expect-error no style prop */}
        <TimelineItem status="Noted" time="1" dateTime="2026-01-01" title="t" style={{}} />
      </>
    )
    expect(typed).toBeTypeOf("function")
  })

  test("a nav badge appears only when it has something to show", () => {
    const link = (badge: string | number | undefined) =>
      renderToString(
        <NavLink href="/" badge={badge}>
          Home
        </NavLink>,
      )
    for (const badge of ["", " ", undefined]) {
      expect(link(badge), JSON.stringify(badge)).not.toContain('data-slot="nav-badge"')
    }
    expect(link(0)).toMatch(/data-slot="nav-badge"[^>]*>0</)
    expect(link("3")).toMatch(/data-slot="nav-badge"[^>]*>3</)
    expect(link(Number.NaN)).not.toContain('data-slot="nav-badge"')
  })

  test("a sparkline is a named image drawn from attributes alone", () => {
    expect(attributes(html, /<svg data-slot="sparkline"[^>]*>/)).toMatchObject({ role: "img", "aria-label": "Views a day: 1 rising to 5" })
    expect(sparklinePoints([1, 3, 2, 5])).toBe("0,30 33.33,16 66.67,23 100,2")
    expect(sparklinePoints([4, 4])).toBe("0,16 100,16")
    expect(sparklinePoints([7])).toBe("0,16 100,16")
    expect(sparklinePoints([])).toBe("")
    expect(sparklinePoints([1, Number.NaN, 2])).toBe("0,30 100,2")
    expect(renderToString(<Sparkline values={[]} label="No data yet" />)).not.toContain("<polyline")
  })

  test("the nav marks the current page by more than colour, and reads a badge with what it counts", () => {
    expect(attributes(html, /<a data-slot="nav-link"[^>]*>/)).toMatchObject({ "aria-current": "page", "data-current": "true", href: "/" })
    expect(html).toMatch(/data-slot="nav-badge"[^>]*>3<span class="sr-only"> waiting<\/span>/)
    expect(html).toMatch(/<ul data-slot="nav-list" role="list"/)
    expect(attributes(html, /<div data-slot="nav-inset"[^>]*>/)).toMatchObject({ "aria-hidden": "true" })
    // No product words by default: without badgeLabel the count is read alone.
    expect(renderToString(<NavLink href="/" badge={0}>Home</NavLink>)).toMatch(/data-slot="nav-badge"[^>]*>0<\/span>/)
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

  test("the dialog is in the server markup and opens and closes without JavaScript", () => {
    const dialog = attributes(html, /<dialog[^>]*>/)
    expect(dialog).toMatchObject({ id: "confirm", "aria-labelledby": "confirm-title", "aria-describedby": "confirm-description" })
    expect(dialog).not.toHaveProperty("open")
    expect(textOf(html, "confirm-title")).toBe("Sure?")
    expect(attributes(html, /<button[^>]*command="show-modal"[^>]*>/)).toMatchObject({ commandfor: "confirm", type: "button" })
    expect(attributes(html, /<button[^>]*command="close"[^>]*>/)).toMatchObject({ commandfor: "confirm", type: "button" })
  })

  test("a dialog without a description has no aria-describedby pointing at nothing", () => {
    const bare = renderToString(
      <Dialog id="bare">
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent>
          <form method="post">
            <DialogHeader>
              <DialogTitle>Sure?</DialogTitle>
            </DialogHeader>
          </form>
        </DialogContent>
      </Dialog>,
    )
    expect(attributes(bare, /<dialog[^>]*>/)).not.toHaveProperty("aria-describedby")
    // Found however deep it sits (here inside a form), so the confirm pattern keeps its description.
    const nested = renderToString(
      <Dialog id="nested">
        <DialogContent>
          <form method="post">
            <DialogHeader>
              <DialogDescription>Deep</DialogDescription>
            </DialogHeader>
          </form>
        </DialogContent>
      </Dialog>,
    )
    expect(attributes(nested, /<dialog[^>]*>/)).toMatchObject({ "aria-describedby": "nested-description" })
  })

  test("the steps keep list semantics", () => {
    expect(attributes(html, /<ol[^>]*data-slot="steps"[^>]*>/)).toMatchObject({ role: "list" })
  })

  test("the meter carries its value as an attribute, and the steps say their state in words", () => {
    expect(attributes(html, /<meter[^>]*>/)).toMatchObject({ value: "40", min: "0", max: "100", "aria-label": "Time left" })
    expect(html).toMatch(/aria-current="step"/)
    expect(html).toMatch(/<span class="sr-only">Done: <\/span>One/)
    expect(html).toMatch(/<span class="sr-only">Failed: <\/span>Four/)
    expect(attributes(html, /<div[^>]*data-slot="field-error"[^>]*>/)).toMatchObject({ role: "alert", id: "f-error" })
  })

  test("an outcome says itself in a heading at the level asked for, with its icon hidden", () => {
    expect(html).toMatch(/<h1 data-slot="outcome-title"[^>]*>Approved<\/h1>/)
    expect(attributes(html, /<h1[^>]*data-slot="outcome-title"[^>]*>/)).toMatchObject({ tabindex: "-1" })
    expect(attributes(html, /<span[^>]*data-slot="outcome-icon"[^>]*>/)).toMatchObject({ "aria-hidden": "true" })
    expect(attributes(html, /<div[^>]*data-slot="outcome"[^>]*>/)).toMatchObject({ "data-tone": "success" })
  })
})

describe("the approval card's parts", () => {
  const html = renderToString(EVERY_COMPONENT)

  test("the risk chip says the risk in words, and the card's title is a heading at the level asked for", () => {
    expect(html).toMatch(/<span data-slot="risk-chip" data-risk="high"[^>]*>High risk<\/span>/)
    expect(html).toMatch(/<h1 data-slot="action-card-title"[^>]*id="card-title"[^>]*>Stop the server oci-runner-1<\/h1>/)
    expect(attributes(html, /<section[^>]*data-slot="action-card"[^>]*>/)).toMatchObject({ "aria-labelledby": "card-title" })
    expect(html).toMatch(/<div data-slot="action-fact" data-tone="success"[^>]*><dt[^>]*>Cost<\/dt><dd[^>]*>Free<\/dd><\/div>/)
  })

  test("a claim and an AI check are labelled figures, and the AI check's label is fixed", () => {
    expect(html).toMatch(/<figure data-slot="claim-quote"[^>]*><figcaption[^>]*>Claude says why<\/figcaption><blockquote[^>]*>\u201cIt is stuck.\u201d<\/blockquote>/)
    expect(AI_CHECK_LABEL).toBe("AI check: verify against the facts above")
    expect(html).toMatch(new RegExp(`<figure data-slot="ai-check" data-state="mismatch"[^>]*><figcaption[^>]*>${AI_CHECK_LABEL}</figcaption>`))
    expect(html).toContain("Does not match the facts")
  })

  test("the uncertainty meter says its level in words and lists what is not known; evidence is a closed <details>", () => {
    expect(html).toMatch(/<figure data-slot="uncertainty-meter" data-level="partial"[^>]*><figcaption[^>]*>What is known about this request<\/figcaption>/)
    expect(html).toContain("Partly known")
    expect(html).toContain("Not told by the request:")
    expect(html).not.toMatch(/data-slot="uncertainty-meter"[^>]*style=/)
    const evidence = /<details data-slot="evidence"[^>]*>[\s\S]*?<\/details>/.exec(html)![0]
    expect(evidence).not.toMatch(/\sopen=/)
    expect(evidence).toContain("It detaches a boot volume")
    expect(evidence).toContain("body.volumeId")
    expect(renderToString(<UncertaintyMeter level="known" />)).not.toContain("Not told by the request:")
    expect(renderToString(<UncertaintyMeter level="unknown" />)).toContain("Not known")
  })

  test("the floor's parts say every state in words, and a dark station shows nothing", () => {
    const token = /<button[^>]*data-slot="work-token"[^>]*>[\s\S]*?<\/button>/.exec(html)![0]
    expect(attributes(token, /<button[^>]*>/)).toMatchObject({ type: "button", "aria-pressed": "true", "data-state": "held" })
    expect(token).toMatch(/data-slot="work-token-state"[^>]*>Held<\/span>/)
    expect(token).toContain(">at Verify<")
    // outline-none sets the outline style to none, so the pressed outline needs its own style.
    expect(attributes(token, /<button[^>]*>/).class).toContain("aria-pressed:outline-solid")
    expect(attributes(html, /<ul[^>]*data-slot="budget-list"[^>]*>/)).toMatchObject({ role: "list", tabindex: "0" })
    expect(token).toMatch(/data-slot="work-token-mark"[^>]*aria-hidden="true"|aria-hidden="true"[^>]*data-slot="work-token-mark"/)
    expect(html).toContain("Held gate: ")
    expect(html).not.toContain("never shown")
    expect(attributes(html, /<div[^>]*data-slot="floor"[^>]*>/)).toMatchObject({ role: "region", tabindex: "0", "aria-label": "The floor" })
    expect(html).toContain('aria-label="KV reads: 61% used, Amber"')
    expect(attributes(html, /<input[^>]*type="range"[^>]*>/)).toMatchObject({ "aria-valuetext": "14:20" })
    expect(attributes(html, /<form[^>]*data-slot="command-bar"[^>]*>/)).not.toHaveProperty("role")
    expect(html).toMatch(/<input[^>]*aria-describedby="[^"]*-hint"/)
    expect(html).toContain("Write · passkey")
    expect(html).toContain("Not available yet")
    expect(html).not.toMatch(/data-slot="(floor|work-token|plan-step|context-pane|budget-item|scrubber)[^"]*"[^>]*style=/)
  })

  test("the request details are a closed <details>, opened by the browser without JavaScript", () => {
    expect(attributes(html, /<details[^>]*>/)).toMatchObject({ "data-slot": "collapsible" })
    expect(attributes(html, /<details[^>]*>/)).not.toHaveProperty("open")
    expect(html).toMatch(/<details[^>]*><summary data-slot="collapsible-trigger"/)
    expect(renderToString(<Collapsible defaultOpen><CollapsibleTrigger>T</CollapsibleTrigger></Collapsible>)).toMatch(/<details[^>]*\sopen=""/)
  })

  test("JSON is pretty-printed, wraps, and keeps every long ID whole for screen readers and copying", () => {
    const block = /<pre data-slot="code-block"[^>]*>[\s\S]*?<\/pre>/.exec(html)![0]
    expect(attributes(block, /<pre[^>]*>/).class).toContain("whitespace-pre-wrap")
    expect(block).toContain('{\n  &quot;id&quot;: &quot;')
    expect(block).toContain(`<span class="sr-only">${OCID}</span>`)
    expect(block).toContain(`data-copy="${OCID}"`)
    expect(block).toContain(`aria-hidden="true" title="${OCID}" class="select-none">${shortenId(OCID)}</span>`)
    expect(shortenId(OCID)).toBe("ocid1.instance\u2026ek2q7a")
    expect(shortenId("9c1f0b6d2e8a4f7c3b5d1e9a0f2c4b6d")).toBe("9c1f0b6d\u20262c4b6d")
    expect(shortenId("short-id-12345")).toBe("short-id-12345")
    expect(attributes(html, /<button[^>]*data-copy=[^>]*>/)).toMatchObject({ type: "button", "aria-label": `Copy ${shortenId(OCID)}` })
    // The shortened form is decoration: a selection copies the whole ID, never both.
    expect(block).toContain(`<span aria-hidden="true" title="${OCID}" class="select-none">`)
  })

  test("only ID-shaped strings are shortened, and an escaped string earlier on does not stop it", () => {
    const shown = (json: unknown) => renderToString(<CodeBlock json={json} />)
    const ids = (json: unknown) => (shown(json).match(/data-slot="short-id"/g) ?? []).length
    expect(ids({ note: "line1\nline2", id: OCID })).toBe(1)
    expect(ids({ path: "C:\\tmp", a: OCID, b: OCID })).toBe(2)
    expect(ids({ digest: "9c1f0b6d2e8a4f7c3b5d1e9a0f2c4b6d8e1a3c5f7b9d0e2a4c6f8b1d3e5a7c9f", uuid: "123e4567-e89b-12d3-a456-426614174000" })).toBe(2)
    // Hosts and names are what the owner checks: never shortened.
    expect(ids({ host: "iaas.uk-london-1.oraclecloud.com.attacker.example", name: "production-database-primary-eu-west" })).toBe(0)
    expect(shown({ host: "iaas.uk-london-1.oraclecloud.com.attacker.example" })).toContain("iaas.uk-london-1.oraclecloud.com.attacker.example")
    // A value JSON cannot write is a sentence, not a failed render.
    expect(shown({ n: 1n })).toContain("cannot be shown as JSON")
    expect(shortenId(OCID, 0)).toBe("ocid1.instance\u2026a")
    expect(shortenId("ocid1.averyveryverylongkindname.x1234")).toBe("ocid1.averyveryverylongkindname.x1234")
  })

  test("headers are a table with column and row headers", () => {
    const table = /<table data-slot="key-value-table"[\s\S]*?<\/table>/.exec(html)![0]
    expect(table).toContain("<caption")
    expect(table).toMatch(/<th scope="col"[^>]*>Name<\/th><th scope="col"[^>]*>Value<\/th>/)
    expect(table).toMatch(/<th scope="row"[^>]*>if-match<\/th><td[^>]*>abc<\/td>/)
  })
})

describe("AskPanel", () => {
  const panel = (props: Partial<Parameters<typeof AskPanel>[0]> = {}) =>
    renderToString(<AskPanel heading="Ask" exchanges={[]} remaining={3} action="/a" {...props} />)
  const ids = (html: string) => Array.from(html.matchAll(/\sid="([^"]*)"/g), (m) => m[1])
  /** The text of the first element with this data-slot, without React's text separators. */
  const slotText = (html: string, slot: string) => new RegExp(`data-slot="${slot}"[^>]*>([\\s\\S]*?)</p>`).exec(html)?.[1].replaceAll("<!-- -->", "")

  test("at the limit there is no field and no form, and the words say why", () => {
    const html = panel({ remaining: 0, exchanges: [{ question: "Which?" }], children: <input type="hidden" name="csrf" />, error: "Too late" })
    expect(html).not.toMatch(/<(form|input|button)\b/)
    expect(slotText(html, "ask-limit")).toBe("No questions are left for this request.")
    expect(slotText(html, "ask-waiting")).toBe("Waiting for an answer.")
  })

  test("an error is an alert the invalid field is described by, after the hint", () => {
    const html = panel({ error: "Still open." })
    const field = attributes(html, /<input[^>]*name="ask"[^>]*>/)
    expect(field["aria-invalid"]).toBe("true")
    const [hint, error] = field["aria-describedby"].split(" ")
    expect(textOf(html, error)).toBe("Still open.")
    expect(ids(html)).toContain(hint)
    expect(attributes(html, /<div[^>]*data-slot="field-error"[^>]*>/)).toMatchObject({ role: "alert", id: error })
  })

  test("without an error the field is not marked invalid and no alert is rendered", () => {
    const html = panel()
    const field = attributes(html, /<input[^>]*name="ask"[^>]*>/)
    expect(field).not.toHaveProperty("aria-invalid")
    expect(field["aria-describedby"].split(" ")).toHaveLength(1)
    expect(html).not.toContain('role="alert"')
  })

  test("the hint says asking decides nothing, and a product can say it in its own words", () => {
    const text = (html: string) => html.replaceAll("<!-- -->", "")
    expect(text(panel())).toContain("Asking does not approve or refuse this request. 3 questions left.")
    expect(text(panel())).not.toContain("Asking changes nothing")
    const own = text(panel({ askingNote: "The request stays open." }))
    expect(own).toContain("The request stays open. 3 questions left.")
    expect(own).not.toContain("Asking does not approve")
  })

  test("the waiting, limit and questions-left words can be replaced", () => {
    const open = panel({ exchanges: [{ question: "Which?" }], waitingLabel: "Pas encore.", remainingLabel: (n) => `Reste ${n}.` })
    expect(slotText(open, "ask-waiting")).toBe("Pas encore.")
    expect(open).toContain("Reste 3.")
    expect(open).not.toContain("questions left")
    expect(slotText(panel({ remaining: 0, limitLabel: "Plus de questions." }), "ask-limit")).toBe("Plus de questions.")
    expect(panel({ remaining: 1 }).replaceAll("<!-- -->", "")).toContain("One question left.")
  })

  test("the section is a region named by its heading, at the level asked for", () => {
    for (const [level, tag] of [[undefined, "h2"], [3, "h3"]] as const) {
      const html = panel({ level })
      const id = attributes(html, /<section[^>]*>/)["aria-labelledby"]
      expect(html).toMatch(new RegExp(`<${tag} id="${id}"[^>]*>Ask</${tag}>`))
    }
    // A name the product gives the section itself wins.
    expect(attributes(panel({ "aria-label": "Questions" }), /<section[^>]*>/)).not.toHaveProperty("aria-labelledby")
    expect(attributes(panel({ "aria-labelledby": "mine" }), /<section[^>]*>/)["aria-labelledby"]).toBe("mine")
  })

  test("an id keeps two separately rendered panels apart", () => {
    // Two renderToString calls put on one page repeat the generated ids; an id of the product's does not.
    expect(ids(panel({ error: "x" }))).toEqual(ids(panel({ error: "x" })))
    const a = panel({ id: "ask-a", error: "x" })
    expect(attributes(a, /<section[^>]*>/).id).toBe("ask-a")
    const all = [...ids(a), ...ids(panel({ id: "ask-b", error: "x" }))]
    expect(new Set(all).size).toBe(all.length)
    for (const id of ids(a)) expect(id).toMatch(/^ask-a(-|$)/)
    expect(attributes(a, /<label[^>]*>/).for).toBe("ask-a-question")
  })
})

// Every story module, loaded through the same plugin as the recipes (built components).
const STORY_MODULES = {
  ...import.meta.glob("../packages/react/src/**/*.stories.tsx", { eager: true }),
  ...import.meta.glob("../stories/**/*.stories.tsx", { eager: true }),
} as Record<string, Parameters<typeof composeStories>[0]>

const RECIPES = path.resolve(import.meta.dirname, "../packages/css/dist/recipes")

describe("HTML recipes", () => {
  const index = JSON.parse(readFileSync(path.join(RECIPES, "recipes.json"), "utf8")) as {
    version: string
    recipes: { id: string; file: string; kind: string; sha256: string }[]
  }
  const stories = Object.values(STORY_MODULES).flatMap((mod) => Object.values(composeStories(mod)) as unknown as (ComponentType & { id: string })[])

  test("there is one recipe for every story, and nothing else unindexed", () => {
    const fromStories = stories.map((s) => `${s.id}.html`).sort()
    const storyRecipes = index.recipes.filter((r) => !["head", "jsonld", "document"].includes(r.kind)).map((r) => r.file).sort()
    expect(storyRecipes).toEqual(fromStories)
    expect(readdirSync(RECIPES).filter((f) => f !== "recipes.json").sort()).toEqual(index.recipes.map((r) => r.file).sort())
  })

  test.each(stories.map((s) => [s.id, s] as const))("%s equals its story's server output", (id, Story) => {
    const recipe = readFileSync(path.join(RECIPES, `${id}.html`), "utf8")
    expect(recipe).toBe(recipeMarkup(renderToString(createElement(Story))))
    expect(recipe).not.toMatch(/\sstyle="/)
  })

  test("dialog recipes carry the {{dialog-id}} placeholder wherever the id goes, and list it", () => {
    const withDialogs = index.recipes.filter((r) => readFileSync(path.join(RECIPES, r.file), "utf8").includes("<dialog"))
    expect(withDialogs.length).toBeGreaterThanOrEqual(3)
    for (const r of withDialogs) {
      const recipe = readFileSync(path.join(RECIPES, r.file), "utf8")
      const PLACEHOLDER = /^\{\{dialog-id(-\d+)?\}\}$/
      for (const [, value] of recipe.matchAll(/\scommandfor="([^"]*)"/g)) expect(value, `${r.file}: commandfor`).toMatch(PLACEHOLDER)
      for (const [, tag] of recipe.matchAll(/(<dialog[^>]*>)/g)) {
        const a = attributes(tag, /<dialog[^>]*>/)
        expect(a.id, `${r.file}: dialog id`).toMatch(PLACEHOLDER)
        expect(a["aria-labelledby"]).toBe(`${a.id}-title`)
        if (a["aria-describedby"]) expect(a["aria-describedby"]).toBe(`${a.id}-description`)
      }
      expect(recipe).not.toMatch(/<dialog[^>]*\sid="(?!\{\{dialog-id)/)
      expect((r as { placeholders?: string[] }).placeholders, r.file).toEqual(placeholders(recipe))
      expect(placeholders(recipe)).toContain("{{dialog-id}}")
    }
  })

  test("recipeMarkup replaces a dialog id everywhere it is used, and nothing else", () => {
    const markup =
      '<button commandfor="x-1" command="show-modal">Open</button><dialog id="x-1" aria-labelledby="x-1-title" aria-describedby="x-1-description">' +
      '<h2 id="x-1-title">T</h2><p id="x-1-description">D</p><p id="x-10">other</p></dialog>'
    expect(recipeMarkup(markup)).toBe(
      '<button commandfor="{{dialog-id}}" command="show-modal">Open</button><dialog id="{{dialog-id}}" aria-labelledby="{{dialog-id}}-title" aria-describedby="{{dialog-id}}-description">' +
        '<h2 id="{{dialog-id}}-title">T</h2><p id="{{dialog-id}}-description">D</p><p id="x-10">other</p></dialog>',
    )
    expect(placeholders(recipeMarkup('<dialog id="a"></dialog><dialog id="b"></dialog>'))).toEqual(["{{dialog-id-1}}", "{{dialog-id-2}}"])
  })

  test("a disabled tab or work token has no press to show", () => {
    const press = /active:/
    const tab = (disabled: boolean) => renderToString(<ui.Tabs defaultValue="a"><ui.TabsTrigger value="b" disabled={disabled}>B</ui.TabsTrigger></ui.Tabs>)
    const token = (disabled: boolean) => renderToString(<ui.WorkToken repo="r" disabled={disabled} />)
    for (const html of [tab, token]) {
      expect(html(false)).toMatch(press)
      expect(html(true)).not.toMatch(press)
    }
  })

  test("chart recipes carry the {{chart-id}} placeholder wherever the id goes, and list it", () => {
    for (const id of ["patterns-chart--line-chart", "patterns-chart--bar-chart"]) {
      const recipe = readFileSync(path.join(RECIPES, `${id}.html`), "utf8")
      expect(attributes(recipe, /<svg[^>]*role="img"[^>]*>/), id).toMatchObject({ "aria-labelledby": "{{chart-id}}-title", "aria-describedby": "{{chart-id}}-desc" })
      expect(recipe).toContain('<title id="{{chart-id}}-title">')
      expect(recipe).toContain('<desc id="{{chart-id}}-desc">')
      // Two copies of a recipe must never share an id, so none is left fixed.
      for (const [, value] of recipe.matchAll(/\sid="([^"]*)"/g)) expect(value, id).toMatch(/^\{\{chart-id\}\}-/)
      const listed = index.recipes.find((r) => r.id === id) as { placeholders?: string[] }
      expect(listed.placeholders).toEqual(["{{chart-id}}"])
    }
    const two = ["a", "b"].map((id) => `<svg role="img" aria-labelledby="${id}-title"><title id="${id}-title">T</title></svg>`).join("")
    expect(placeholders(recipeMarkup(two))).toEqual(["{{chart-id-1}}", "{{chart-id-2}}"])
  })

  test("the index's hashes match the files", () => {
    for (const r of index.recipes) {
      const hash = createHash("sha256").update(readFileSync(path.join(RECIPES, r.file), "utf8")).digest("hex")
      expect(hash, r.file).toBe(r.sha256)
    }
  })

  test('the head recipes declare private or public for search, and pages are lang="en-GB"', () => {
    const read = (f: string) => readFileSync(path.join(RECIPES, f), "utf8")
    const priv = read("head-private.html")
    expect(priv).toContain('<meta name="robots" content="noindex, nofollow">')
    expect(priv).not.toMatch(/ld\+json|og:|rel="canonical"/)
    expect(priv).toContain(`<meta name="tankster-ui" content="css@${index.version}">`)
    const pub = read("head-public.html")
    for (const needle of ['name="robots" content="index, follow"', 'name="description"', 'rel="canonical"', 'property="og:title"', 'property="og:image"', "application/ld+json"]) {
      expect(pub, needle).toContain(needle)
    }
    expect(pub).toContain(`<meta name="tankster-ui" content="css@${index.version}">`)
    expect(JSON.parse(read("jsonld-organization.json"))["@type"]).toBe("Organization")
    const app = JSON.parse(read("jsonld-software-application.json"))
    expect(app["@type"]).toBe("SoftwareApplication")
    expect(app.offers["@type"]).toBe("Offer")
    expect(read("document.html")).toContain('<html lang="en-GB">')
    for (const f of ["head-private.html", "head-public.html", "document.html"]) expect(read(f)).not.toMatch(/\sstyle=/)
    // The page shell's backdrop is written by hand: it must stay the component's own markup.
    expect(read("document.html")).toContain(renderToString(<ui.AmbientBackdrop />))
  })
})

// The JSX above as text, so the coverage test can see which components it renders.
const EVERY_COMPONENT_SOURCE = (await import("node:fs")).readFileSync(new URL(import.meta.url), "utf8")

describe("Segmented and Tabs", () => {
  test("Segmented renders a named radio group with the indicator and no inline style", () => {
    const html = renderToString(
      <Segmented legend="Show products for">
        <SegmentedOption name="for" value="all" defaultChecked>
          Everyone
        </SegmentedOption>
        <SegmentedOption name="for" value="owners">
          Owners
        </SegmentedOption>
      </Segmented>
    )
    expect(html).toContain('data-slot="spark"')
    expect(html).toContain("Show products for")
    expect(html).toContain('type="radio"')
    expect(html).not.toContain("style=")
  })
  test("Segmented takes the surface level of glass, which never blurs, and is otherwise the popover level", () => {
    const at = (level?: "popover" | "surface") =>
      renderToString(
        <Segmented legend="Show products for" level={level}>
          <SegmentedOption name="for" value="all" defaultChecked>
            Everyone
          </SegmentedOption>
        </Segmented>
      )
    const classes = (html: string) => /<fieldset[^>]*class="([^"]*)"/.exec(html)![1].split(" ")
    expect(classes(at("surface"))).toContain("glass-surface")
    expect(classes(at("surface"))).not.toContain("glass")
    for (const html of [at(), at("popover")]) expect(classes(html)).toContain("glass")
    expect(at("surface")).not.toContain("level=")
    expect(at("surface")).not.toContain("style=")
  })
  test("Tabs renders the first panel chosen, wired to its tab, with no inline style", () => {
    const html = renderToString(
      <Tabs defaultValue="a">
        <TabsList aria-label="Sections">
          <TabsTrigger value="a">A</TabsTrigger>
          <TabsTrigger value="b">B</TabsTrigger>
        </TabsList>
        <TabsContent value="a">One</TabsContent>
        <TabsContent value="b">Two</TabsContent>
      </Tabs>
    )
    expect(html).toContain('aria-selected="true"')
    expect(html).toContain('role="tabpanel"')
    expect(html).toMatch(/<div[^>]*role="tabpanel"[^>]*hidden/)
    expect(html).not.toContain("style=")
  })
})
