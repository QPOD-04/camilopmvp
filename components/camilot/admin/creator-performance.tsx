import { ChartLineIcon } from "lucide-react"
import { NO_DATA_YET, NO_VALUE, showCount, showDate, showMoney, showNumber, showPercent, showText } from "@/lib/admin/display"
import type {
  CreatorPerformanceSummary,
  PerformanceGroup,
  PerformanceRecord,
  ReliabilitySummary,
} from "@/lib/creators/performance"
import { DataList, Panel } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

/**
 * Creator performance, rendered only from stored records.
 *
 * When creator_performance holds nothing for a creator, this says so and explains where the
 * data will come from. It does not draw an empty chart, and it does not print zeros: a metric
 * with no measurement behind it shows the unavailable marker instead.
 */

const PLATFORM_LABEL: Record<string, string> = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" }
const SOURCE_LABEL: Record<string, string> = {
  manual: "Entered by admin",
  platform_api: "Platform API",
  brand_reported: "Reported by brand",
  import: "Imported",
}

function GroupTable({ title, groups }: { title: string; groups: PerformanceGroup[] }) {
  if (!groups.length) return null
  return (
    <div>
      <p className="eyebrow">{title}</p>
      <Table className="mt-2">
        <TableHeader>
          <TableRow>
            <TableHead>{title}</TableHead>
            <TableHead className="text-right">Records</TableHead>
            <TableHead className="text-right">Views</TableHead>
            <TableHead className="text-right">Engagement rate</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map((group) => (
            <TableRow key={group.key}>
              <TableCell>{PLATFORM_LABEL[group.key] ?? showText(group.key)}</TableCell>
              <TableCell className="num text-right">{showNumber(group.records)}</TableCell>
              <TableCell className="num text-right">{showCount(group.views)}</TableCell>
              <TableCell className="num text-right">{showPercent(group.engagementRate)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function PerformanceRecordsTable({ records }: { records: PerformanceRecord[] }) {
  return (
    <Table className="min-w-[980px]">
      <TableHeader>
        <TableRow>
          <TableHead>Campaign</TableHead>
          <TableHead>Platform</TableHead>
          <TableHead>Content</TableHead>
          <TableHead className="text-right">Views</TableHead>
          <TableHead className="text-right">Engagement</TableHead>
          <TableHead className="text-right">ER</TableHead>
          <TableHead className="text-right">Conversions</TableHead>
          <TableHead className="text-right">Revenue</TableHead>
          <TableHead className="text-right">CPM</TableHead>
          <TableHead>Published</TableHead>
          <TableHead>Reported</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {records.map((record) => (
          <TableRow key={record.id}>
            <TableCell className="max-w-[200px]">
              {showText(record.campaignName ?? record.campaignId)}
              {record.campaignCategory ? (
                <span className="mt-0.5 block text-xs text-muted-foreground">{record.campaignCategory}</span>
              ) : null}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {record.platform ? (PLATFORM_LABEL[record.platform] ?? record.platform) : NO_VALUE}
            </TableCell>
            <TableCell className="max-w-[220px]">
              {record.contentUrl ? (
                <a
                  className="underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
                  href={record.contentUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  {showText(record.contentTitle ?? record.contentType)}
                </a>
              ) : (
                showText(record.contentTitle ?? record.contentType)
              )}
            </TableCell>
            <TableCell className="num text-right">{showCount(record.views)}</TableCell>
            <TableCell className="num text-right">{showCount(record.engagement)}</TableCell>
            <TableCell className="num text-right">{showPercent(record.engagementRate)}</TableCell>
            <TableCell className="num text-right">{showNumber(record.conversions)}</TableCell>
            <TableCell className="num text-right">{showMoney(record.revenue, record.currency)}</TableCell>
            <TableCell className="num text-right">{showMoney(record.cpm, record.currency)}</TableCell>
            <TableCell className="whitespace-nowrap">{showDate(record.publishedAt)}</TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground">
              {record.snapshotLabel ? (
                <span className="block">{record.snapshotLabel}</span>
              ) : null}
              <span className="block text-xs">{showDate(record.snapshotAt)}</span>
              <span className="block text-xs">{SOURCE_LABEL[record.source] ?? record.source}</span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function ReliabilityPanel({ reliability }: { reliability: ReliabilitySummary | null }) {
  if (!reliability) {
    return (
      <p className="text-sm leading-6 text-muted-foreground">
        {NO_DATA_YET}. Turnaround is measured from the deliverable timeline, which is recorded once this creator works a
        campaign through Camilot. Creator time and time spent waiting on brand approvals are tracked separately, so
        approval delays are never counted against the creator.
      </p>
    )
  }
  const days = (hours: number | null) => (hours == null ? NO_VALUE : `${(hours / 24).toFixed(1)} days`)
  return (
    <DataList
      columns={2}
      items={[
        { label: "Deliverables", value: showNumber(reliability.deliverables) },
        { label: "Published", value: showNumber(reliability.published) },
        { label: "Average creator time", value: days(reliability.averageCreatorHours) },
        { label: "Average brand approval wait", value: days(reliability.averageBrandWaitingHours) },
        { label: "Average revisions", value: reliability.averageRevisions == null ? NO_VALUE : reliability.averageRevisions.toFixed(1) },
        {
          label: "On time",
          value:
            reliability.onTime == null
              ? NO_VALUE
              : `${reliability.onTime} on time, ${reliability.late ?? 0} late`,
        },
      ]}
    />
  )
}

export function CreatorPerformancePanel({
  summary,
  records,
  reliability,
  historyHref,
}: {
  summary: CreatorPerformanceSummary
  records: PerformanceRecord[]
  reliability: ReliabilitySummary | null
  historyHref: string
}) {
  return (
    <Panel>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg">Performance</h2>
        {summary.records ? (
          <Button nativeButton={false} variant="ghost" size="sm" render={<a href={historyHref} />}>
            Full history
          </Button>
        ) : null}
      </div>

      {summary.records ? (
        <div className="mt-4 grid grid-cols-1 gap-5">
          <DataList
            columns={2}
            items={[
              { label: "Campaigns", value: showNumber(summary.campaigns) },
              { label: "Content pieces", value: showNumber(summary.contentPieces) },
              { label: "Total views", value: showCount(summary.totals.views) },
              { label: "Average engagement rate", value: showPercent(summary.averages.engagementRate) },
              { label: "Total conversions", value: showNumber(summary.totals.conversions) },
              { label: "Attributed revenue", value: showMoney(summary.totals.revenue) },
              { label: "First published", value: showDate(summary.firstPublishedAt) },
              { label: "Last published", value: showDate(summary.lastPublishedAt) },
            ]}
          />
          <div className="overflow-x-auto">
            <PerformanceRecordsTable records={records} />
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            Each row is a reported snapshot, not a running total. A campaign reported twice keeps both records, so an
            earlier result is never overwritten by a later one.
          </p>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-border-strong px-5 py-8 text-center">
          <span className="mx-auto mb-4 grid size-10 place-items-center rounded-xl bg-surface-sunken text-muted-foreground">
            <ChartLineIcon className="size-5" />
          </span>
          <p className="font-medium">No performance data yet.</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Views, engagement, conversions and cost efficiency appear here once this creator completes a campaign
            through Camilot and its results are recorded.
          </p>
        </div>
      )}

      <div className="mt-6 border-t border-border pt-5">
        <p className="eyebrow">Reliability and turnaround</p>
        <div className="mt-3">
          <ReliabilityPanel reliability={reliability} />
        </div>
      </div>

      {summary.records ? (
        <div className="mt-6 grid grid-cols-1 gap-5 border-t border-border pt-5">
          <GroupTable title="Platform" groups={summary.byPlatform} />
          <GroupTable title="Campaign category" groups={summary.byCategory} />
          <GroupTable title="Content type" groups={summary.byContentType} />
          {summary.best ? (
            <p className="text-[0.8125rem] text-muted-foreground">
              Best performing record: {showCount(summary.best.views)} views
              {summary.best.campaignName ? ` on ${summary.best.campaignName}` : ""}
              {summary.best.publishedAt ? `, published ${showDate(summary.best.publishedAt)}` : ""}.
            </p>
          ) : null}
        </div>
      ) : null}
    </Panel>
  )
}

export function PerformanceCostSummary({ summary }: { summary: CreatorPerformanceSummary }) {
  const anyCost =
    summary.averages.cpm != null ||
    summary.averages.cpc != null ||
    summary.averages.cpa != null ||
    summary.averages.cpe != null
  if (!anyCost) {
    return (
      <p className="text-sm text-muted-foreground">
        {NO_DATA_YET}. Cost efficiency needs a recorded spend alongside the delivery figures. Nothing is estimated when
        spend is missing.
      </p>
    )
  }
  return (
    <DataList
      columns={2}
      items={[
        { label: "Total spend", value: showMoney(summary.totals.spend) },
        { label: "Average CPM", value: showMoney(summary.averages.cpm) },
        { label: "Average CPC", value: showMoney(summary.averages.cpc) },
        { label: "Average CPA", value: showMoney(summary.averages.cpa) },
        { label: "Average CPE", value: showMoney(summary.averages.cpe) },
        {
          label: "Return on spend",
          value:
            summary.totals.revenue != null && summary.totals.spend
              ? `${(summary.totals.revenue / summary.totals.spend).toFixed(2)}x`
              : NO_VALUE,
        },
      ]}
    />
  )
}