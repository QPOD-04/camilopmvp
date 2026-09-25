/**
 * Creator performance records and the aggregates built from them.
 *
 * Every figure here is a sum, an average or a max of rows that exist in creator_performance.
 * Nothing is modelled, estimated or filled in: when the inputs for a metric are absent the
 * result is null and the screen says so rather than printing a zero that reads as a
 * measurement.
 *
 * Rows are snapshots, not a current state. The same creator, campaign and content can appear
 * more than once with different reporting periods, and both remain part of the history.
 */

export type PerformanceRecord = {
  id: string
  campaignId: string | null
  campaignName: string | null
  campaignCategory: string | null
  campaignObjective: string | null
  platform: string | null
  contentType: string | null
  contentTitle: string | null
  contentUrl: string | null
  impressions: number | null
  reach: number | null
  views: number | null
  likes: number | null
  comments: number | null
  shares: number | null
  saves: number | null
  engagement: number | null
  /** engagement over the widest reported audience figure. Null unless both exist. */
  engagementRate: number | null
  clicks: number | null
  conversions: number | null
  revenue: number | null
  spend: number | null
  currency: string
  cpm: number | null
  cpc: number | null
  cpa: number | null
  cpe: number | null
  creatorExecutionHours: number | null
  brandWaitingHours: number | null
  revisions: number | null
  repeatSelection: boolean
  publishedAt: string | null
  periodStart: string | null
  periodEnd: string | null
  snapshotAt: string | null
  snapshotLabel: string | null
  source: string
  notes: string | null
}

export type PerformanceGroup = {
  key: string
  records: number
  views: number | null
  engagement: number | null
  engagementRate: number | null
  conversions: number | null
  revenue: number | null
  spend: number | null
}

export type ReliabilitySummary = {
  deliverables: number
  published: number
  /** Time the creator was responsible for, averaged over deliverables that recorded any. */
  averageCreatorHours: number | null
  /** Time spent waiting on brand approvals. Reported separately and never charged to the creator. */
  averageBrandWaitingHours: number | null
  averageRevisions: number | null
  onTime: number | null
  late: number | null
}

export type CreatorPerformanceSummary = {
  records: number
  campaigns: number
  contentPieces: number
  totals: {
    impressions: number | null
    reach: number | null
    views: number | null
    engagement: number | null
    clicks: number | null
    conversions: number | null
    revenue: number | null
    spend: number | null
  }
  averages: {
    views: number | null
    engagementRate: number | null
    cpm: number | null
    cpc: number | null
    cpa: number | null
    cpe: number | null
  }
  best: PerformanceRecord | null
  byPlatform: PerformanceGroup[]
  byCategory: PerformanceGroup[]
  byContentType: PerformanceGroup[]
  firstPublishedAt: string | null
  lastPublishedAt: string | null
}

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function iso(value: unknown): string | null {
  if (!value) return null
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** Denominator for an engagement rate: the widest audience figure actually reported. */
function audienceBase(row: Record<string, unknown>): number | null {
  for (const key of ["impressions", "reach", "views"]) {
    const value = numeric(row[key])
    if (value != null && value > 0) return value
  }
  return null
}

export function performanceRecord(
  row: Record<string, unknown>,
  campaignNames: Map<string, string> = new Map()
): PerformanceRecord {
  const engagement = numeric(row.engagement)
  const base = audienceBase(row)
  const campaignId = row.campaign_id ? String(row.campaign_id) : null
  return {
    id: String(row.id ?? ""),
    campaignId,
    campaignName: campaignId ? (campaignNames.get(campaignId) ?? null) : null,
    campaignCategory: text(row.campaign_category),
    campaignObjective: text(row.campaign_objective),
    platform: text(row.platform),
    contentType: text(row.content_type),
    contentTitle: text(row.content_title),
    contentUrl: text(row.content_url),
    impressions: numeric(row.impressions),
    reach: numeric(row.reach),
    views: numeric(row.views),
    likes: numeric(row.likes),
    comments: numeric(row.comments),
    shares: numeric(row.shares),
    saves: numeric(row.saves),
    engagement,
    engagementRate: engagement != null && base != null ? (engagement / base) * 100 : null,
    clicks: numeric(row.clicks),
    conversions: numeric(row.conversions),
    revenue: numeric(row.revenue),
    spend: numeric(row.spend),
    currency: String(row.currency ?? "INR"),
    cpm: numeric(row.cpm),
    cpc: numeric(row.cpc),
    cpa: numeric(row.cpa),
    cpe: numeric(row.cpe),
    creatorExecutionHours: numeric(row.creator_execution_hours),
    brandWaitingHours: numeric(row.brand_waiting_hours),
    revisions: numeric(row.revisions),
    repeatSelection: Boolean(row.repeat_selection),
    publishedAt: iso(row.published_at),
    periodStart: text(row.period_start),
    periodEnd: text(row.period_end),
    snapshotAt: iso(row.snapshot_at),
    snapshotLabel: text(row.snapshot_label),
    source: String(row.source ?? "manual"),
    notes: text(row.notes),
  }
}

function text(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const trimmed = String(value).trim()
  return trimmed === "" ? null : trimmed
}

/** Sums only the values that exist. All-null input stays null instead of collapsing to 0. */
function total(records: PerformanceRecord[], pick: (record: PerformanceRecord) => number | null): number | null {
  let sum: number | null = null
  for (const record of records) {
    const value = pick(record)
    if (value == null) continue
    sum = (sum ?? 0) + value
  }
  return sum
}

function mean(records: PerformanceRecord[], pick: (record: PerformanceRecord) => number | null): number | null {
  const values = records.map(pick).filter((value): value is number => value != null)
  if (!values.length) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function group(records: PerformanceRecord[], pick: (record: PerformanceRecord) => string | null): PerformanceGroup[] {
  const buckets = new Map<string, PerformanceRecord[]>()
  for (const record of records) {
    const key = pick(record)
    if (!key) continue
    const list = buckets.get(key) ?? []
    list.push(record)
    buckets.set(key, list)
  }
  return [...buckets.entries()]
    .map(([key, rows]) => ({
      key,
      records: rows.length,
      views: total(rows, (row) => row.views),
      engagement: total(rows, (row) => row.engagement),
      engagementRate: mean(rows, (row) => row.engagementRate),
      conversions: total(rows, (row) => row.conversions),
      revenue: total(rows, (row) => row.revenue),
      spend: total(rows, (row) => row.spend),
    }))
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || a.key.localeCompare(b.key))
}

export function summarisePerformance(records: PerformanceRecord[]): CreatorPerformanceSummary {
  const published = records.map((record) => record.publishedAt).filter((value): value is string => Boolean(value)).sort()
  const withViews = records.filter((record) => record.views != null)
  return {
    records: records.length,
    campaigns: new Set(records.map((record) => record.campaignId).filter(Boolean)).size,
    // Content is identified by its URL when there is one, otherwise by the row itself, so
    // two snapshots of the same post are not counted as two pieces of content.
    contentPieces: new Set(records.map((record) => record.contentUrl ?? record.id)).size,
    totals: {
      impressions: total(records, (record) => record.impressions),
      reach: total(records, (record) => record.reach),
      views: total(records, (record) => record.views),
      engagement: total(records, (record) => record.engagement),
      clicks: total(records, (record) => record.clicks),
      conversions: total(records, (record) => record.conversions),
      revenue: total(records, (record) => record.revenue),
      spend: total(records, (record) => record.spend),
    },
    averages: {
      views: mean(records, (record) => record.views),
      engagementRate: mean(records, (record) => record.engagementRate),
      cpm: mean(records, (record) => record.cpm),
      cpc: mean(records, (record) => record.cpc),
      cpa: mean(records, (record) => record.cpa),
      cpe: mean(records, (record) => record.cpe),
    },
    best: withViews.length
      ? withViews.reduce((best, record) => ((record.views ?? 0) > (best.views ?? 0) ? record : best))
      : null,
    byPlatform: group(records, (record) => record.platform),
    byCategory: group(records, (record) => record.campaignCategory),
    byContentType: group(records, (record) => record.contentType),
    firstPublishedAt: published[0] ?? null,
    lastPublishedAt: published[published.length - 1] ?? null,
  }
}

export type DeliverableRecord = {
  id: string
  campaignId: string | null
  platform: string | null
  contentType: string | null
  title: string | null
  status: string
  dueAt: string | null
  briefReceivedAt: string | null
  scriptSubmittedAt: string | null
  scriptApprovedAt: string | null
  rawVideoSubmittedAt: string | null
  rawVideoApprovedAt: string | null
  finalVideoSubmittedAt: string | null
  finalVideoApprovedAt: string | null
  publishedAt: string | null
  revisions: number
  creatorHours: number | null
  brandWaitingHours: number | null
}

export function deliverableRecord(row: Record<string, unknown>): DeliverableRecord {
  return {
    id: String(row.id ?? ""),
    campaignId: row.campaign_id ? String(row.campaign_id) : null,
    platform: text(row.platform),
    contentType: text(row.content_type),
    title: text(row.title),
    status: String(row.status ?? ""),
    dueAt: iso(row.due_at),
    briefReceivedAt: iso(row.brief_received_at),
    scriptSubmittedAt: iso(row.script_submitted_at),
    scriptApprovedAt: iso(row.script_approved_at),
    rawVideoSubmittedAt: iso(row.raw_video_submitted_at),
    rawVideoApprovedAt: iso(row.raw_video_approved_at),
    finalVideoSubmittedAt: iso(row.final_video_submitted_at),
    finalVideoApprovedAt: iso(row.final_video_approved_at),
    publishedAt: iso(row.published_at),
    revisions: Number(row.revisions ?? 0),
    creatorHours: numeric(row.creator_hours),
    brandWaitingHours: numeric(row.brand_waiting_hours),
  }
}

/**
 * Reliability from the deliverable timeline.
 *
 * Creator time and brand waiting time are reported separately because they answer different
 * questions. A creator who submitted every asset within a day is reliable even if the brand
 * sat on approvals for a week, so approval delays are never folded into the creator figure.
 */
export function summariseReliability(deliverables: DeliverableRecord[]): ReliabilitySummary | null {
  if (!deliverables.length) return null
  const withDue = deliverables.filter((entry) => entry.dueAt && entry.publishedAt)
  const creatorHours = deliverables.map((entry) => entry.creatorHours).filter((value): value is number => value != null && value > 0)
  const brandHours = deliverables
    .map((entry) => entry.brandWaitingHours)
    .filter((value): value is number => value != null && value > 0)
  const average = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null)
  return {
    deliverables: deliverables.length,
    published: deliverables.filter((entry) => entry.publishedAt).length,
    averageCreatorHours: average(creatorHours),
    averageBrandWaitingHours: average(brandHours),
    averageRevisions: average(deliverables.map((entry) => entry.revisions)),
    onTime: withDue.length ? withDue.filter((entry) => entry.publishedAt! <= entry.dueAt!).length : null,
    late: withDue.length ? withDue.filter((entry) => entry.publishedAt! > entry.dueAt!).length : null,
  }
}
