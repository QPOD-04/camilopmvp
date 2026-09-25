import { notFound } from "next/navigation"
import { ArrowLeftIcon } from "lucide-react"
import { requireAdmin } from "@/lib/auth"
import { adminCreatorDetail } from "@/lib/db/admin-creators"
import { NO_DATA_YET, showCount, showDate, showDays, showMoney, showNumber, showPercent } from "@/lib/admin/display"
import { DataList, EmptyState, Panel, PageHeader } from "@/components/camilot/bits"
import {
  PerformanceCostSummary,
  PerformanceRecordsTable,
  ReliabilityPanel,
} from "@/components/camilot/admin/creator-performance"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Creator performance history" }

const PLATFORM_LABEL: Record<string, string> = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" }
const STATUS_LABEL: Record<string, string> = {
  briefed: "Briefed",
  script_submitted: "Script submitted",
  script_approved: "Script approved",
  raw_submitted: "Raw video submitted",
  raw_approved: "Raw video approved",
  final_submitted: "Final video submitted",
  final_approved: "Final video approved",
  published: "Published",
  cancelled: "Cancelled",
}

export default async function CreatorPerformanceHistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin()
  if (!admin) return null

  const { id } = await params
  const detail = await adminCreatorDetail(id)
  if (!detail) notFound()

  const { creator, performance, performanceSummary: summary, deliverables, reliability } = detail
  const profileHref = `/admin/creators/${creator.creatorCode || creator.id}`

  return (
    <div className="grid grid-cols-1 gap-6">
      <div>
        <Button nativeButton={false} variant="ghost" size="sm" render={<a href={profileHref} />} data-icon="inline-start">
          <ArrowLeftIcon />
          {creator.name}
        </Button>
      </div>

      <PageHeader
        eyebrow={creator.creatorCode || "Creator"}
        title="Performance history"
        description="Every recorded result for this creator, kept as a history rather than a single current figure. An archived creator keeps their history."
      />

      {summary.records ? (
        <>
          <Panel tone="sunken">
            <DataList
              columns={2}
              items={[
                { label: "Records", value: showNumber(summary.records) },
                { label: "Campaigns", value: showNumber(summary.campaigns) },
                { label: "Content pieces", value: showNumber(summary.contentPieces) },
                { label: "Total impressions", value: showCount(summary.totals.impressions) },
                { label: "Total reach", value: showCount(summary.totals.reach) },
                { label: "Total views", value: showCount(summary.totals.views) },
                { label: "Total engagement", value: showCount(summary.totals.engagement) },
                { label: "Average views", value: showCount(summary.averages.views) },
                { label: "Average engagement rate", value: showPercent(summary.averages.engagementRate) },
                { label: "Total clicks", value: showNumber(summary.totals.clicks) },
                { label: "Total conversions", value: showNumber(summary.totals.conversions) },
                { label: "Attributed revenue", value: showMoney(summary.totals.revenue) },
              ]}
            />
          </Panel>

          <Panel>
            <h2 className="text-lg">Cost efficiency</h2>
            <div className="mt-4">
              <PerformanceCostSummary summary={summary} />
            </div>
          </Panel>

          <Panel padded={false} className="border-0">
            <div className="overflow-x-auto">
              <PerformanceRecordsTable records={performance} />
            </div>
          </Panel>
        </>
      ) : (
        <EmptyState
          title="No performance data yet."
          body="This creator has not completed a campaign through Camilot. Views, engagement, conversions and cost efficiency will appear here as results are recorded, and each report is kept as its own snapshot."
        />
      )}

      <Panel>
        <h2 className="text-lg">Reliability and turnaround</h2>
        <p className="mt-1.5 text-[0.8125rem] leading-5 text-muted-foreground">
          Creator time covers brief to script, approval to submission, and approval to publication. Time spent waiting
          for brand approvals is reported separately and never counted against the creator.
        </p>
        <div className="mt-4">
          <ReliabilityPanel reliability={reliability} />
        </div>

        {deliverables.length ? (
          <div className="mt-6 overflow-x-auto">
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Deliverable</TableHead>
                  <TableHead>Platform</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Brief</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead className="text-right">Creator time</TableHead>
                  <TableHead className="text-right">Brand wait</TableHead>
                  <TableHead className="text-right">Revisions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deliverables.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>{entry.title ?? entry.contentType ?? NO_DATA_YET}</TableCell>
                    <TableCell>{entry.platform ? (PLATFORM_LABEL[entry.platform] ?? entry.platform) : "--"}</TableCell>
                    <TableCell>{STATUS_LABEL[entry.status] ?? entry.status}</TableCell>
                    <TableCell className="whitespace-nowrap">{showDate(entry.briefReceivedAt)}</TableCell>
                    <TableCell className="whitespace-nowrap">{showDate(entry.publishedAt)}</TableCell>
                    <TableCell className="num text-right">
                      {showDays(entry.creatorHours == null ? null : Math.round((entry.creatorHours / 24) * 10) / 10)}
                    </TableCell>
                    <TableCell className="num text-right">
                      {showDays(
                        entry.brandWaitingHours == null ? null : Math.round((entry.brandWaitingHours / 24) * 10) / 10
                      )}
                    </TableCell>
                    <TableCell className="num text-right">{showNumber(entry.revisions)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null}
      </Panel>
    </div>
  )
}
