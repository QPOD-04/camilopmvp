import { requireAdmin } from "@/lib/auth"
import { creatorPerformanceOverview } from "@/lib/db/admin-creators"
import { NO_DATA_YET, showCount, showDate, showMoney, showNumber, showPercent, showText } from "@/lib/admin/display"
import { EmptyState, PageHeader, Panel } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Creator Performance" }

/**
 * Creator performance foundation.
 *
 * The scores Camilot will eventually rank creators by (reliability, quality, delivery speed)
 * are derived from completed campaigns. The storage exists; nothing populates it yet. This
 * page therefore reports only what is actually recorded, and says so plainly when that is
 * nothing, rather than presenting a modelled number as a measurement.
 */
const PLANNED_SCORES = [
  {
    name: "Reliability score",
    source: "On-time delivery, revision count and drop-outs recorded per campaign deliverable.",
  },
  {
    name: "Content quality score",
    source: "Brand approval rate and revisions needed before approval.",
  },
  {
    name: "Delivery speed",
    source: "Hours between brief acceptance and first submission, measured per deliverable.",
  },
  {
    name: "Category fit",
    source: "Engagement and conversion outcomes grouped by campaign category.",
  },
  {
    name: "Repeat selection rate",
    source: "Share of campaigns where a brand selected this creator again.",
  },
]

export default async function CreatorPerformancePage() {
  const admin = await requireAdmin()
  if (!admin) return null

  const overview = await creatorPerformanceOverview()

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Creators"
        title="Creator Performance"
        description="Outcomes recorded against creators as campaigns complete. Only measured values appear here."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Creators in database</p>
          <p className="mt-1 text-2xl tabular-nums">{showNumber(overview.creators)}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Creators with recorded outcomes</p>
          <p className="mt-1 text-2xl tabular-nums">{showNumber(overview.withData)}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Results recorded</p>
          <p className="mt-1 text-2xl tabular-nums">
            {overview.totals.records ? showNumber(overview.totals.records) : NO_DATA_YET}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Attributed revenue</p>
          <p className="mt-1 text-2xl tabular-nums">
            {overview.totals.revenue == null ? NO_DATA_YET : showMoney(overview.totals.revenue)}
          </p>
        </div>
      </div>

      {overview.rows.length ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <Table className="min-w-[1080px]">
            <TableHeader>
              <TableRow>
                <TableHead>Creator</TableHead>
                <TableHead>Creator Code</TableHead>
                <TableHead className="text-right">Records</TableHead>
                <TableHead className="text-right">Campaigns</TableHead>
                <TableHead className="text-right">Views</TableHead>
                <TableHead className="text-right">Engagement rate</TableHead>
                <TableHead className="text-right">Conversions</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
                <TableHead className="text-right">Spend</TableHead>
                <TableHead className="text-right">Repeat picks</TableHead>
                <TableHead>Last published</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {overview.rows.map((row) => (
                <TableRow key={row.creatorId}>
                  <TableCell className="font-medium">
                    <a
                      className="underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
                      href={`/admin/creators/${row.creatorId}`}
                    >
                      {showText(row.name)}
                    </a>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{showText(row.creatorCode)}</TableCell>
                  <TableCell className="text-right tabular-nums">{showNumber(row.records)}</TableCell>
                  <TableCell className="text-right tabular-nums">{showNumber(row.campaigns)}</TableCell>
                  <TableCell className="text-right tabular-nums">{showCount(row.views)}</TableCell>
                  <TableCell className="text-right tabular-nums">{showPercent(row.engagementRate)}</TableCell>
                  <TableCell className="text-right tabular-nums">{showNumber(row.conversions)}</TableCell>
                  <TableCell className="text-right tabular-nums">{showMoney(row.revenue)}</TableCell>
                  <TableCell className="text-right tabular-nums">{showMoney(row.spend)}</TableCell>
                  <TableCell className="text-right tabular-nums">{showNumber(row.repeatSelections)}</TableCell>
                  <TableCell className="whitespace-nowrap">{showDate(row.lastPublishedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title="No performance data yet"
          body="Outcomes are recorded when creators complete campaign deliverables through Camilot. Until then there is nothing measured to rank, and no score is estimated."
          action={
            <Button nativeButton={false} variant="outline" render={<a href="/admin/creators" />}>
              Open Creator Database
            </Button>
          }
        />
      )}

      {overview.platforms.length || overview.categories.length || overview.contentTypes.length ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {(
            [
              ["By platform", overview.platforms],
              ["By campaign category", overview.categories],
              ["By content type", overview.contentTypes],
            ] as const
          ).map(([title, groups]) =>
            groups.length ? (
              <Panel key={title} padded={false}>
                <p className="eyebrow px-5 pt-5">{title}</p>
                <Table className="mt-3 border-0">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Group</TableHead>
                      <TableHead className="text-right">Views</TableHead>
                      <TableHead className="text-right">ER</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {groups.map((group) => (
                      <TableRow key={group.key}>
                        <TableCell>{showText(group.key)}</TableCell>
                        <TableCell className="text-right tabular-nums">{showCount(group.views)}</TableCell>
                        <TableCell className="text-right tabular-nums">{showPercent(group.engagementRate)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Panel>
            ) : null
          )}
        </div>
      ) : null}

      <Panel tone="sunken">
        <h2 className="text-lg">Scores this data will produce</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          The storage for each of these is in place. They stay unavailable until campaigns supply the inputs.
        </p>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PLANNED_SCORES.map((score) => (
            <div key={score.name} className="rounded-xl border border-border bg-surface p-3.5">
              <dt className="text-[0.8125rem] font-medium">{score.name}</dt>
              <dd className="mt-1 text-xs leading-5 text-muted-foreground">{score.source}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  )
}
