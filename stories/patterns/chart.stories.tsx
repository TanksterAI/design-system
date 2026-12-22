import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

import { SERIES_ENCODINGS } from "./chart-encodings"
import { SeriesMarker } from "./chart-marker"

// A chart is a picture of a table, so it always ships with the table. Plain SVG, no chart library, so it
// renders on the server under a nonce-only CSP. The rules this pattern follows, in the order a reader meets them:
//   1. Colour is never the only code. Each series also has its own line style and marker (or, for bars, solid
//      against outlined), and is named at the end of its line, so nobody has to match a swatch in a legend.
//   2. The colours are the data-visualisation roles (series-1 … series-6, in that order). Each series, each ramp step
//      and each diverging end is 3:1 against the surface it sits on; the series' own label text is 4.5:1. Gridlines use
//      `gridline`, which has its own 1.5:1 floor and must be quieter than every series: it is not held to 3:1.
//   3. A sentence says what the chart shows, and the table with every value is one tap away.
//   4. Ids are per instance. A chart takes an `id` that must be unique on the page: its title and description are
//      `{id}-title` and `{id}-desc`, and the svg names them with `aria-labelledby` and `aria-describedby`. Two charts on
//      one page never share an id. The recipes say `{{chart-id}}` where the id goes: a copied recipe gives each chart its own.
// Each series has its own marker and dash (see chart-encodings.ts); six is the limit: past that, group or filter, because the seventh colour cannot be told from the others.
// Literal class names, so Tailwind builds them (see chart-marker.tsx).
const STROKE = ["stroke-series-1", "stroke-series-2", "stroke-series-3"]

const meta = {
  title: "Patterns/Chart",
  // Each chart brings its own glass.
  parameters: { surface: "none" },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const WEEKS = ["W1", "W2", "W3", "W4", "W5", "W6"]
const APPROVED = [12, 15, 14, 19, 22, 24]
const DECLINED = [6, 5, 8, 4, 6, 5]
const EXPIRED = [2, 3, 1, 3, 2, 1]

// The plot area, in the viewBox's own units.
const LEFT = 30
const RIGHT = 232
const TOP = 14
const BOTTOM = 160
const MAX = 25
const x = (i: number) => LEFT + (i * (RIGHT - LEFT)) / (WEEKS.length - 1)
const y = (v: number) => BOTTOM - (v / MAX) * (BOTTOM - TOP)
const points = (values: number[]) => values.map((v, i) => `${x(i)},${y(v).toFixed(1)}`).join(" ")

function LineChartFigure({ id }: { id: string }) {
  return (
    <Card className="w-[420px] max-w-full">
      <CardHeader>
        <CardTitle>
          <h2 className="m-0 text-lg font-semibold">Approvals each week</h2>
        </CardTitle>
        <CardDescription>The last six weeks, by what the owner decided.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <figure className="m-0 flex flex-col gap-3">
          <div className="glass-inset rounded-xl p-3">
            <svg
              role="img"
              aria-labelledby={`${id}-title`}
              aria-describedby={`${id}-desc`}
              viewBox="0 0 320 190"
              className="block h-auto w-full"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <title id={`${id}-title`}>Approvals each week, weeks 1 to 6</title>
              <desc id={`${id}-desc`}>
                Approved rises from 12 to 24. Declined stays between 4 and 8. Expired stays at 3 or fewer. The table below has every value.
              </desc>
              {[0, 10, 20].map((tick) => (
                <g key={tick}>
                  <line x1={LEFT} x2={RIGHT} y1={y(tick)} y2={y(tick)} className="stroke-gridline" strokeWidth={1} />
                  <text x={LEFT - 6} y={y(tick) + 4} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                    {tick}
                  </text>
                </g>
              ))}
              {WEEKS.map((week, i) => (
                <text key={week} x={x(i)} y={BOTTOM + 20} textAnchor="middle" className="fill-muted-foreground text-[11px]">
                  {week}
                </text>
              ))}
              {[APPROVED, DECLINED, EXPIRED].map((values, s) => {
                const { n, dash } = SERIES_ENCODINGS[s]
                return (
                  <g key={n}>
                    <polyline points={points(values)} className={STROKE[s]} strokeWidth={2.5} strokeDasharray={dash ?? undefined} />
                    {values.map((v, i) => (
                      <SeriesMarker key={i} series={n} cx={x(i)} cy={y(v)} />
                    ))}
                  </g>
                )
              })}
              {/* Direct labels: the series is named where it ends, in its own colour (4.5:1). */}
              <text x={RIGHT + 10} y={y(APPROVED[5]) + 4} className="fill-series-1 text-xs font-semibold">
                Approved
              </text>
              <text x={RIGHT + 10} y={y(DECLINED[5]) + 4} className="fill-series-2 text-xs font-semibold">
                Declined
              </text>
              <text x={RIGHT + 10} y={y(EXPIRED[5]) + 4} className="fill-series-3 text-xs font-semibold">
                Expired
              </text>
            </svg>
          </div>
          <figcaption className="text-sm text-muted-foreground">
            Approved rose from 12 to 24 a week. Declined stayed between 4 and 8, and expired at 3 or fewer.
          </figcaption>
        </figure>
        <Collapsible>
          <CollapsibleTrigger>Show the values as a table</CollapsibleTrigger>
          <CollapsibleContent>
            <Table label="Approvals each week">
              <TableCaption>Approvals each week, by decision</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Week</TableHead>
                  <TableHead scope="col">Approved</TableHead>
                  <TableHead scope="col">Declined</TableHead>
                  <TableHead scope="col">Expired</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {WEEKS.map((week, i) => (
                  <TableRow key={week}>
                    <TableCell>{week}</TableCell>
                    <TableCell>{APPROVED[i]}</TableCell>
                    <TableCell>{DECLINED[i]}</TableCell>
                    <TableCell>{EXPIRED[i]}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  )
}

/**
 * The values are one press away: the table opens, and closes again. Not before a screenshot (the visual test marks
 * its canvas): the browser can then paint the text a pixel off, with nothing left moving (#91).
 */
async function opensTable(canvasElement: HTMLElement, name: string) {
  const summary = within(canvasElement).getByText("Show the values as a table")
  const region = canvasElement.querySelector(`[aria-label="${name}"]`)
  await expect(summary).toBeVisible()
  await expect(region).not.toBeVisible()
  if (canvasElement.dataset.screenshot !== undefined) return
  await userEvent.click(summary)
  await expect(region).toBeVisible()
  await expect(within(canvasElement).getAllByRole("row").length).toBeGreaterThan(3)
  await userEvent.click(summary)
  await expect(region).not.toBeVisible()
  summary.closest("summary")!.blur()
}

export const LineChart: Story = {
  render: () => <LineChartFigure id="chart-approvals-weeks" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // The chart is named and described, every series is named in words, and the table is there.
    await expect(canvas.getByRole("img", { name: /approvals each week/i })).toBeInTheDocument()
    for (const name of ["Approved", "Declined", "Expired"]) {
      await expect(canvasElement.querySelector("svg")!.textContent).toContain(name)
    }
    await expect(canvas.getByText(/approved rose from 12 to 24/i)).toBeVisible()
    await opensTable(canvasElement, "Approvals each week")
  },
}

const CHANNELS = [
  { name: "Phone", thisWeek: 14, lastWeek: 11 },
  { name: "Email", thisWeek: 9, lastWeek: 12 },
  { name: "Slack", thisWeek: 6, lastWeek: 5 },
]
const BAR_LEFT = 54
const BAR_SCALE = 9 // viewBox units per approval
const BAR_H = 14

function BarChartFigure({ id }: { id: string }) {
  return (
    <Card className="w-[420px] max-w-full">
      <CardHeader>
        <CardTitle>
          <h2 className="m-0 text-lg font-semibold">Approvals by channel</h2>
        </CardTitle>
        <CardDescription>This week against last week.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <figure className="m-0 flex flex-col gap-3">
          <div className="glass-inset rounded-xl p-3">
            <svg role="img" aria-labelledby={`${id}-title`} aria-describedby={`${id}-desc`} viewBox="0 0 320 150" className="block h-auto w-full" fill="none">
              <title id={`${id}-title`}>Approvals by channel, this week and last week</title>
              <desc id={`${id}-desc`}>
                Phone had the most, 14 this week and 11 last week. Email fell from 12 to 9. Slack rose from 5 to 6. The table below has every value.
              </desc>
              {[0, 5, 10, 15].map((tick) => (
                <line key={tick} x1={BAR_LEFT + tick * BAR_SCALE} x2={BAR_LEFT + tick * BAR_SCALE} y1={4} y2={146} className="stroke-gridline" strokeWidth={1} />
              ))}
              {CHANNELS.map((channel, i) => {
                const top = 10 + i * 46
                return (
                  <g key={channel.name}>
                    <text x={BAR_LEFT - 8} y={top + 21} textAnchor="end" className="fill-foreground text-xs">
                      {channel.name}
                    </text>
                    {/* This week: solid. */}
                    <rect x={BAR_LEFT} y={top} width={channel.thisWeek * BAR_SCALE} height={BAR_H} rx={2} className="fill-series-1" />
                    <text x={BAR_LEFT + channel.thisWeek * BAR_SCALE + 6} y={top + 11} className="fill-series-1 text-xs font-semibold tabular-nums">
                      {i === 0 ? `This week ${channel.thisWeek}` : channel.thisWeek}
                    </text>
                    {/* Last week: an outline, not a second fill, so it differs by form as well as by hue. */}
                    <rect
                      x={BAR_LEFT + 1}
                      y={top + BAR_H + 4 + 1}
                      width={channel.lastWeek * BAR_SCALE - 2}
                      height={BAR_H - 2}
                      rx={2}
                      className="stroke-series-2"
                      strokeWidth={2}
                    />
                    <text x={BAR_LEFT + channel.lastWeek * BAR_SCALE + 6} y={top + BAR_H + 4 + 11} className="fill-series-2 text-xs font-semibold tabular-nums">
                      {i === 0 ? `Last week ${channel.lastWeek}` : channel.lastWeek}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
          <figcaption className="text-sm text-muted-foreground">
            Phone had the most: 14 this week against 11 last week. Email fell from 12 to 9, and Slack rose from 5 to 6.
          </figcaption>
        </figure>
        <Collapsible>
          <CollapsibleTrigger>Show the values as a table</CollapsibleTrigger>
          <CollapsibleContent>
            <Table label="Approvals by channel">
              <TableCaption>Approvals by channel</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Channel</TableHead>
                  <TableHead scope="col">This week</TableHead>
                  <TableHead scope="col">Last week</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {CHANNELS.map((channel) => (
                  <TableRow key={channel.name}>
                    <TableCell>{channel.name}</TableCell>
                    <TableCell>{channel.thisWeek}</TableCell>
                    <TableCell>{channel.lastWeek}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  )
}

export const BarChart: Story = {
  render: () => <BarChartFigure id="chart-approvals-channel" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole("img", { name: /approvals by channel/i })).toBeInTheDocument()
    await expect(canvasElement.querySelector("figcaption")).toBeVisible()
    await expect(canvasElement.querySelector("figcaption")!.textContent).toMatch(/phone had the most/i)
    await opensTable(canvasElement, "Approvals by channel")
  },
}
