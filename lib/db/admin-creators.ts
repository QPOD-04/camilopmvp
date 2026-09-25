/**
 * Data layer for the admin creator database.
 *
 * Deliberately separate from lib/db/store.ts. updateDb() there reads every row of every
 * table into memory, mutates, then diffs and writes the whole mirror back; that is workable
 * for a handful of campaigns but not for a master creator dataset or a thousand-row import.
 * Everything here issues targeted queries and batched upserts instead.
 *
 * Reads and writes go through the request-scoped Supabase client, so row level security
 * applies with the operator's own identity. The admin-only tables (creator_contacts,
 * creator_internal, creator_imports, creator_import_issues) are protected by policies that
 * require public.is_admin(); nothing here uses the service role key.
 */

import type { SupabaseClient } from "@supabase/supabase-js"
import { createSupabaseServer } from "@/lib/supabase/server"
import { tierForFollowers } from "@/lib/domain/constants"
import { normaliseHandle, type ParsedCreator, type RowIssue } from "@/lib/creators/import-parse"
import { SUPPORTED_PLATFORMS, type SupportedPlatform } from "@/lib/creators/import-schema"
import { creatorCompleteness, type Completeness } from "@/lib/creators/completeness"
import {
  deliverableRecord,
  performanceRecord,
  summarisePerformance,
  summariseReliability,
  type CreatorPerformanceSummary,
  type DeliverableRecord,
  type PerformanceRecord,
  type ReliabilitySummary,
} from "@/lib/creators/performance"

async function client(): Promise<SupabaseClient> {
  const supabase = await createSupabaseServer()
  if (!supabase) throw new Error("Supabase is not available.")
  return supabase
}

/** Supabase caps a single response at 1000 rows, so anything unbounded is paged. */
const PAGE = 1000

async function selectAll<T>(
  supabase: SupabaseClient,
  table: string,
  columns: string
): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select(columns).range(from, from + PAGE - 1)
    if (error) throw new Error(`${table}: ${error.message}`)
    const batch = (data ?? []) as T[]
    out.push(...batch)
    if (batch.length < PAGE) return out
  }
}

/**
 * A creator's presence on one platform.
 *
 * followers and subscribers are separate on purpose: a YouTube row carries subscribers and
 * leaves followers null, and the reverse for Instagram and TikTok. audienceSize is the
 * database's generated coalesce of the two and exists only so the list can be ranked; it is
 * never presented as "followers".
 */
export type PlatformRow = {
  platform: SupportedPlatform
  channelName: string
  url: string
  followers: number | null
  subscribers: number | null
  audienceSize: number | null
  averageViews: number | null
  averageLikes: number | null
  engagementRate: number | null
  isPrimary: boolean
}

export type AdminCreatorRow = {
  id: string
  creatorCode: string
  name: string
  status: string
  verificationStatus: string
  city: string
  state: string
  country: string
  primaryCategory: string
  secondaryCategories: string[]
  niche: string
  creatorType: string
  languages: string[]
  contentTypes: string[]
  isDemo: boolean
  createdAt: string
  updatedAt: string
  archivedAt: string | null
  platforms: PlatformRow[]
  /** Largest follower count across non-YouTube platforms. */
  followers: number | null
  /** Largest YouTube subscriber count. */
  subscribers: number | null
  /** Largest of the two, for ranking only. */
  audienceSize: number | null
  engagementRate: number | null
  averageViews: number | null
  turnaroundDays: number | null
  availableForBrandDeals: boolean | null
  availableForAffiliate: boolean | null
  availableForClipping: boolean | null
  reelRate: number | null
  rateCurrency: string
  blacklisted: boolean
}

const PLATFORM_ORDER: Record<string, number> = { instagram: 0, youtube: 1, tiktok: 2 }

function platformFromJson(value: unknown): PlatformRow {
  const row = (value ?? {}) as Record<string, unknown>
  return {
    platform: row.platform as SupportedPlatform,
    channelName: String(row.channelName ?? row.channel_name ?? ""),
    url: String(row.url ?? ""),
    followers: numeric(row.followers),
    subscribers: numeric(row.subscribers),
    audienceSize: numeric(row.audienceSize ?? row.audience_size),
    averageViews: numeric(row.averageViews ?? row.average_views),
    averageLikes: numeric(row.averageLikes ?? row.average_likes),
    engagementRate: numeric(row.engagementRate ?? row.engagement_rate),
    isPrimary: Boolean(row.isPrimary ?? row.is_primary),
  }
}

/** Rows straight off creator_platforms, used by the profile page. */
function platformFromTable(row: Record<string, unknown>): PlatformRow {
  return {
    platform: row.platform as SupportedPlatform,
    channelName: String(row.channel_name ?? ""),
    url: String(row.url ?? ""),
    followers: numeric(row.followers),
    subscribers: numeric(row.subscribers),
    audienceSize: numeric(row.audience_size),
    averageViews: numeric(row.average_views),
    averageLikes: numeric(row.average_likes),
    engagementRate: numeric(row.engagement_rate),
    isPrimary: Boolean(row.is_primary),
  }
}

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function isoOrNull(value: unknown): string | null {
  if (!value) return null
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String).filter((entry) => entry.trim() !== "") : []
}

export const CREATOR_SORTS = [
  { value: "creator_code", label: "Creator code" },
  { value: "name", label: "Name" },
  { value: "followers", label: "Followers" },
  { value: "subscribers", label: "Subscribers" },
  { value: "engagement", label: "Engagement rate" },
  { value: "views", label: "Average views" },
  { value: "rate", label: "Reel rate" },
  { value: "turnaround", label: "Turnaround" },
  { value: "added", label: "Recently added" },
  { value: "updated", label: "Recently updated" },
] as const

export type CreatorSort = (typeof CREATOR_SORTS)[number]["value"]

/** Which sorts read better newest-first when the operator has not picked a direction. */
export const DEFAULT_DESCENDING: CreatorSort[] = [
  "followers",
  "subscribers",
  "engagement",
  "views",
  "rate",
  "added",
  "updated",
]

export type CreatorFilters = {
  search?: string
  status?: string
  verification?: string
  creatorType?: string
  primaryCategory?: string
  secondaryCategory?: string
  niche?: string
  contentType?: string
  audienceGender?: string
  ageGroup?: string
  audienceCountry?: string
  audienceCity?: string
  audienceInterest?: string
  country?: string
  state?: string
  city?: string
  language?: string
  platform?: string
  followersMin?: number | null
  followersMax?: number | null
  subscribersMin?: number | null
  subscribersMax?: number | null
  engagementMin?: number | null
  engagementMax?: number | null
  viewsMin?: number | null
  viewsMax?: number | null
  rateMin?: number | null
  rateMax?: number | null
  turnaroundMax?: number | null
  brandDeals?: boolean
  affiliate?: boolean
  clipping?: boolean
  blacklisted?: boolean
}

export type CreatorQuery = CreatorFilters & {
  sort?: CreatorSort
  direction?: "asc" | "desc"
  page?: number
  pageSize?: number
}

export type CreatorFacets = {
  statuses: string[]
  verifications: string[]
  creatorTypes: string[]
  primaryCategories: string[]
  secondaryCategories: string[]
  niches: string[]
  contentTypes: string[]
  countries: string[]
  states: string[]
  cities: string[]
  languages: string[]
  audienceCountries: string[]
  audienceCities: string[]
  audienceInterests: string[]
  platforms: string[]
}

export type CreatorDatabaseResult = {
  rows: AdminCreatorRow[]
  total: number
  page: number
  pageSize: number
  pageCount: number
  sort: CreatorSort
  direction: "asc" | "desc"
}

export const CREATOR_PAGE_SIZES = [25, 50, 100] as const
const DEFAULT_PAGE_SIZE = 25

/** Filters go to the database as one jsonb argument; absent keys mean "no constraint". */
function filterPayload(query: CreatorQuery): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  const put = (key: string, value: unknown) => {
    if (value === null || value === undefined) return
    if (typeof value === "string" && value.trim() === "") return
    payload[key] = typeof value === "string" ? value.trim() : value
  }
  put("search", query.search)
  put("status", query.status)
  put("verification", query.verification)
  put("creatorType", query.creatorType)
  put("primaryCategory", query.primaryCategory)
  put("secondaryCategory", query.secondaryCategory)
  put("niche", query.niche)
  put("contentType", query.contentType)
  put("audienceGender", query.audienceGender)
  put("ageGroup", query.ageGroup)
  put("audienceCountry", query.audienceCountry)
  put("audienceCity", query.audienceCity)
  put("audienceInterest", query.audienceInterest)
  put("country", query.country)
  put("state", query.state)
  put("city", query.city)
  put("language", query.language)
  put("platform", query.platform)
  put("followersMin", query.followersMin)
  put("followersMax", query.followersMax)
  put("subscribersMin", query.subscribersMin)
  put("subscribersMax", query.subscribersMax)
  put("engagementMin", query.engagementMin)
  put("engagementMax", query.engagementMax)
  put("viewsMin", query.viewsMin)
  put("viewsMax", query.viewsMax)
  put("rateMin", query.rateMin)
  put("rateMax", query.rateMax)
  put("turnaroundMax", query.turnaroundMax)
  if (query.brandDeals) payload.brandDeals = true
  if (query.affiliate) payload.affiliate = true
  if (query.clipping) payload.clipping = true
  if (query.blacklisted !== undefined) payload.blacklisted = query.blacklisted
  return payload
}

function creatorRowFromJson(value: unknown): AdminCreatorRow {
  const row = (value ?? {}) as Record<string, unknown>
  const platforms = (Array.isArray(row.platform_rows) ? row.platform_rows : [])
    .map(platformFromJson)
    .filter((entry) => Boolean(entry.platform))
    .sort(
      (a, b) =>
        Number(b.isPrimary) - Number(a.isPrimary) ||
        (PLATFORM_ORDER[a.platform] ?? 9) - (PLATFORM_ORDER[b.platform] ?? 9)
    )
  return {
    id: String(row.id ?? ""),
    creatorCode: String(row.creator_code ?? ""),
    name: String(row.name ?? ""),
    status: String(row.status ?? ""),
    verificationStatus: String(row.verification_status ?? ""),
    city: String(row.city ?? ""),
    state: String(row.state ?? ""),
    country: String(row.country ?? ""),
    primaryCategory: String(row.primary_category ?? row.niche ?? ""),
    secondaryCategories: strings(row.secondary_categories),
    niche: String(row.niche ?? ""),
    creatorType: String(row.creator_type ?? ""),
    languages: strings(row.languages),
    contentTypes: strings(row.content_types),
    isDemo: Boolean(row.is_demo),
    createdAt: isoOrNull(row.created_at) ?? "",
    updatedAt: isoOrNull(row.updated_at) ?? "",
    archivedAt: isoOrNull(row.archived_at),
    platforms,
    followers: numeric(row.followers),
    subscribers: numeric(row.subscribers),
    audienceSize: numeric(row.audience_size),
    engagementRate: numeric(row.engagement_rate),
    averageViews: numeric(row.average_views),
    turnaroundDays: numeric(row.turnaround_days),
    availableForBrandDeals: (row.available_for_brand_deals as boolean | null) ?? null,
    availableForAffiliate: (row.available_for_affiliate as boolean | null) ?? null,
    availableForClipping: (row.available_for_clipping as boolean | null) ?? null,
    reelRate: numeric(row.reel_rate),
    rateCurrency: String(row.rate_currency ?? "INR"),
    blacklisted: Boolean(row.blacklisted),
  }
}

/**
 * One page of the creator database.
 *
 * Search, every filter, the sort and the page window are all resolved by
 * public.admin_creator_search, which returns the page plus the matching total in a single
 * statement. The previous implementation paged every creator and every child table into this
 * process and filtered in JavaScript, which cannot hold up as the network grows.
 */
export async function creatorDatabase(query: CreatorQuery = {}): Promise<CreatorDatabaseResult> {
  const supabase = await client()

  const sort: CreatorSort = CREATOR_SORTS.some((option) => option.value === query.sort)
    ? (query.sort as CreatorSort)
    : "creator_code"
  const direction = query.direction ?? (DEFAULT_DESCENDING.includes(sort) ? "desc" : "asc")
  const pageSize = CREATOR_PAGE_SIZES.includes((query.pageSize ?? 0) as (typeof CREATOR_PAGE_SIZES)[number])
    ? (query.pageSize as number)
    : DEFAULT_PAGE_SIZE
  const requestedPage = Math.max(1, Math.trunc(query.page ?? 1))

  const payload = {
    ...filterPayload(query),
    sort,
    direction,
    limit: pageSize,
    offset: (requestedPage - 1) * pageSize,
  }

  const { data, error } = await supabase.rpc("admin_creator_search", { p_filters: payload })
  if (error) throw new Error(`admin_creator_search: ${error.message}`)

  const result = (data ?? {}) as { total?: number; rows?: unknown[] }
  const total = Number(result.total ?? 0)
  const pageCount = Math.max(1, Math.ceil(total / pageSize))

  // A filter change can leave the operator past the end of the new result set. Re-ask for the
  // last page rather than showing an empty table that looks like "no matches".
  if (requestedPage > pageCount && total > 0) {
    return creatorDatabase({ ...query, page: pageCount, pageSize, sort, direction })
  }

  return {
    rows: (result.rows ?? []).map(creatorRowFromJson),
    total,
    page: Math.min(requestedPage, pageCount),
    pageSize,
    pageCount,
    sort,
    direction,
  }
}

/** Distinct filter values, queried independently of the current page. */
export async function creatorFacets(): Promise<CreatorFacets> {
  const supabase = await client()
  const { data, error } = await supabase.rpc("admin_creator_facets")
  if (error) throw new Error(`admin_creator_facets: ${error.message}`)
  const row = (data ?? {}) as Record<string, unknown>
  return {
    statuses: strings(row.statuses),
    verifications: strings(row.verifications),
    creatorTypes: strings(row.creatorTypes),
    primaryCategories: strings(row.primaryCategories),
    secondaryCategories: strings(row.secondaryCategories),
    niches: strings(row.niches),
    contentTypes: strings(row.contentTypes),
    countries: strings(row.countries),
    states: strings(row.states),
    cities: strings(row.cities),
    languages: strings(row.languages),
    audienceCountries: strings(row.audienceCountries),
    audienceCities: strings(row.audienceCities),
    audienceInterests: strings(row.audienceInterests),
    platforms: strings(row.platforms),
  }
}

export type AdminCreatorDetail = {
  creator: AdminCreatorRow & { bio: string; gender: string | null; subNiches: string[] }
  contact: { email: string | null; phone: string | null; dateOfBirth: string | null }
  audience: Record<string, unknown> | null
  rates: Record<string, unknown> | null
  availability: Record<string, unknown> | null
  internal: Record<string, unknown> | null
  performance: PerformanceRecord[]
  performanceSummary: CreatorPerformanceSummary
  deliverables: DeliverableRecord[]
  reliability: ReliabilitySummary | null
  completeness: Completeness
  campaignCount: number
}

/** Accepts either the internal id or the CAM- code, so operator-facing links can use either. */
export async function adminCreatorDetail(idOrCode: string): Promise<AdminCreatorDetail | null> {
  const supabase = await client()
  const column = /^CAM-\d+$/i.test(idOrCode) ? "creator_code" : "id"
  const { data: creatorRow, error } = await supabase
    .from("creators")
    .select("*")
    .eq(column, column === "creator_code" ? idOrCode.toUpperCase() : idOrCode)
    .maybeSingle()
  if (error) throw new Error(`creators: ${error.message}`)
  if (!creatorRow) return null

  const id = String((creatorRow as Record<string, unknown>).id)
  const [platformsResult, contact, audience, rates, availability, internal, performance, deliverables, links] =
    await Promise.all([
      supabase.from("creator_platforms").select("*").eq("creator_id", id),
      supabase.from("creator_contacts").select("*").eq("creator_id", id).maybeSingle(),
      supabase.from("creator_audience").select("*").eq("creator_id", id).maybeSingle(),
      supabase.from("creator_rates").select("*").eq("creator_id", id).maybeSingle(),
      supabase.from("creator_availability").select("*").eq("creator_id", id).maybeSingle(),
      supabase.from("creator_internal").select("*").eq("creator_id", id).maybeSingle(),
      // Ordered newest snapshot first. Rows are history, so nothing is deduplicated here.
      supabase
        .from("creator_performance")
        .select("*")
        .eq("creator_id", id)
        .order("snapshot_at", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("creator_deliverables").select("*").eq("creator_id", id).order("created_at", { ascending: false }),
      supabase.from("campaign_creators").select("id", { count: "exact", head: true }).eq("creator_id", id),
    ])

  const row = creatorRow as Record<string, unknown>
  const creatorPlatforms = ((platformsResult.data ?? []) as Record<string, unknown>[])
    .map(platformFromTable)
    .sort(
      (a, b) =>
        Number(b.isPrimary) - Number(a.isPrimary) ||
        (PLATFORM_ORDER[a.platform] ?? 9) - (PLATFORM_ORDER[b.platform] ?? 9)
    )
  const rate = (rates.data ?? null) as Record<string, unknown> | null
  const avail = (availability.data ?? null) as Record<string, unknown> | null
  const contactRow = (contact.data ?? null) as Record<string, unknown> | null
  const internalRow = (internal.data ?? null) as Record<string, unknown> | null
  const audienceRow = (audience.data ?? null) as Record<string, unknown> | null

  const performanceRows = (performance.data ?? []) as Record<string, unknown>[]
  const campaignIds = [...new Set(performanceRows.map((entry) => entry.campaign_id).filter(Boolean).map(String))]
  const campaignNames = new Map<string, string>()
  if (campaignIds.length) {
    const { data: campaigns } = await supabase.from("campaigns").select("id, name").in("id", campaignIds)
    for (const campaign of (campaigns ?? []) as Record<string, unknown>[]) {
      campaignNames.set(String(campaign.id), String(campaign.name ?? ""))
    }
  }

  const records = performanceRows.map((entry) => performanceRecord(entry, campaignNames))
  const deliverableRows = ((deliverables.data ?? []) as Record<string, unknown>[]).map(deliverableRecord)

  const creator = {
    id,
    creatorCode: String(row.creator_code ?? ""),
    name: String(row.name ?? ""),
    status: String(row.status ?? ""),
    verificationStatus: String(row.verification_status ?? ""),
    city: String(row.city ?? ""),
    state: String(row.state ?? ""),
    country: String(row.country ?? ""),
    primaryCategory: String(row.primary_category ?? "") || String(row.niche ?? ""),
    secondaryCategories: strings(row.secondary_categories),
    niche: String(row.niche ?? ""),
    creatorType: String(row.creator_type ?? ""),
    languages: strings(row.languages),
    contentTypes: strings(row.content_types),
    isDemo: Boolean(row.is_demo),
    createdAt: isoOrNull(row.created_at) ?? "",
    updatedAt: isoOrNull(row.updated_at) ?? "",
    archivedAt: isoOrNull(row.archived_at),
    platforms: creatorPlatforms,
    followers: headline(creatorPlatforms, (entry) => entry.followers, "max"),
    subscribers: headline(creatorPlatforms, (entry) => entry.subscribers, "max"),
    audienceSize: headline(creatorPlatforms, (entry) => entry.audienceSize, "max"),
    engagementRate: headline(creatorPlatforms, (entry) => entry.engagementRate, "mean"),
    averageViews: headline(creatorPlatforms, (entry) => entry.averageViews, "max"),
    turnaroundDays: numeric(avail?.turnaround_days),
    availableForBrandDeals: (avail?.available_for_brand_deals as boolean | null) ?? null,
    availableForAffiliate: (avail?.available_for_affiliate as boolean | null) ?? null,
    availableForClipping: (avail?.available_for_clipping as boolean | null) ?? null,
    reelRate: numeric(rate?.reel_rate),
    rateCurrency: String(rate?.currency ?? "INR"),
    blacklisted: Boolean(internalRow?.blacklisted),
    bio: String(row.bio ?? ""),
    gender: (row.gender as string | null) ?? null,
    subNiches: strings(row.sub_niches),
  }

  const contactDetails = {
    email: (contactRow?.email as string | null) ?? null,
    phone: (contactRow?.phone as string | null) ?? null,
    dateOfBirth: (contactRow?.date_of_birth as string | null) ?? null,
  }

  return {
    creator,
    contact: contactDetails,
    audience: audienceRow,
    rates: rate,
    availability: avail,
    internal: internalRow,
    performance: records,
    performanceSummary: summarisePerformance(records),
    deliverables: deliverableRows,
    reliability: summariseReliability(deliverableRows),
    completeness: creatorCompleteness({
      creator,
      contact: contactDetails,
      platforms: creatorPlatforms,
      audience: audienceRow,
      rates: rate,
      availability: avail,
      internal: internalRow,
    }),
    campaignCount: links.count ?? 0,
  }
}

/** Headline number across platforms: the largest count, or the mean for a rate. */
function headline(
  platforms: PlatformRow[],
  pick: (entry: PlatformRow) => number | null,
  mode: "max" | "mean"
): number | null {
  const values = platforms.map(pick).filter((value): value is number => value != null)
  if (!values.length) return null
  if (mode === "max") return Math.max(...values)
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

// ---------------------------------------------------------------------------
// Import: duplicate detection, preview, execution
// ---------------------------------------------------------------------------

export type RowPlan = {
  rowNumber: number
  action: "new" | "update"
  name: string
  creatorCode: string | null
  creatorId: string | null
  matchedBy: "creator_code" | "email" | "platform_handle" | null
  platforms: string[]
}

export type ImportPlan = {
  totalRows: number
  newCount: number
  updateCount: number
  invalidCount: number
  plans: RowPlan[]
  issues: RowIssue[]
  headers: string[]
  unknownColumns: string[]
}

type ExistingIndex = {
  byCode: Map<string, string>
  byEmail: Map<string, string>
  byHandle: Map<string, string>
  codeById: Map<string, string>
  nameById: Map<string, string>
}

async function existingIndex(supabase: SupabaseClient): Promise<ExistingIndex> {
  const [creators, contacts, platforms] = await Promise.all([
    selectAll<Record<string, unknown>>(supabase, "creators", "id, creator_code, name"),
    selectAll<Record<string, unknown>>(supabase, "creator_contacts", "creator_id, email"),
    selectAll<Record<string, unknown>>(supabase, "creator_platforms", "creator_id, platform, channel_name"),
  ])
  const byCode = new Map<string, string>()
  const codeById = new Map<string, string>()
  const nameById = new Map<string, string>()
  for (const row of creators) {
    const id = String(row.id)
    const code = String(row.creator_code ?? "")
    if (code) {
      byCode.set(code.toUpperCase(), id)
      codeById.set(id, code)
    }
    nameById.set(id, String(row.name ?? ""))
  }
  const byEmail = new Map<string, string>()
  for (const row of contacts) {
    const email = String(row.email ?? "").trim().toLowerCase()
    if (email) byEmail.set(email, String(row.creator_id))
  }
  const byHandle = new Map<string, string>()
  for (const row of platforms) {
    byHandle.set(`${row.platform}:${normaliseHandle(String(row.channel_name ?? ""))}`, String(row.creator_id))
  }
  return { byCode, byEmail, byHandle, codeById, nameById }
}

/**
 * Resolves each parsed row against the database using the required hierarchy:
 * creator code, then email, then platform plus channel handle.
 *
 * Rows are also matched against earlier rows of the same file, so a CSV that lists the same
 * creator twice updates one record instead of silently creating two.
 */
export function planImport(
  parsed: { valid: ParsedCreator[]; issues: RowIssue[]; headers: string[]; unknownColumns: string[]; totalRows: number },
  index: ExistingIndex
): ImportPlan {
  const plans: RowPlan[] = []
  const rejected: RowIssue[] = []
  const claimedCode = new Map<string, string>()
  const claimedEmail = new Map<string, string>()
  const claimedHandle = new Map<string, string>()
  let newCount = 0
  let updateCount = 0

  for (const row of parsed.valid) {
    let creatorId: string | null = null
    let matchedBy: RowPlan["matchedBy"] = null

    const code = row.creatorCode?.toUpperCase() ?? null
    if (code) {
      const hit = index.byCode.get(code) ?? claimedCode.get(code) ?? null
      if (hit) {
        creatorId = hit
        matchedBy = "creator_code"
      }
    }
    if (!creatorId && row.email) {
      const email = row.email.toLowerCase()
      const hit = index.byEmail.get(email) ?? claimedEmail.get(email) ?? null
      if (hit) {
        creatorId = hit
        matchedBy = "email"
      }
    }
    if (!creatorId) {
      for (const platform of row.platforms) {
        const key = `${platform.platform}:${normaliseHandle(platform.channelName)}`
        const hit = index.byHandle.get(key) ?? claimedHandle.get(key) ?? null
        if (hit) {
          creatorId = hit
          matchedBy = "platform_handle"
          break
        }
      }
    }

    // A row carrying no complete platform can only enrich a creator that already exists.
    // Matched, it is an ordinary update; unmatched, it would create a creator with no
    // reachable channel, so it is rejected here with the problem the parser recorded.
    if (!creatorId && row.requiresExistingMatch) {
      rejected.push({
        rowNumber: row.rowNumber,
        creatorName: row.fullName,
        problem: row.platformProblem ?? "No social platform has both a channel name and a URL",
        cells: row.cells,
      })
      continue
    }

    const action: RowPlan["action"] = creatorId ? "update" : "new"
    // Within-file identity: a later row for the same creator must resolve to the same
    // target, so subsequent rows count as updates rather than new records.
    const pendingId = creatorId ?? `pending:${row.rowNumber}`
    if (code) claimedCode.set(code, pendingId)
    if (row.email) claimedEmail.set(row.email.toLowerCase(), pendingId)
    for (const platform of row.platforms) {
      claimedHandle.set(`${platform.platform}:${normaliseHandle(platform.channelName)}`, pendingId)
    }

    if (action === "new") newCount += 1
    else updateCount += 1

    plans.push({
      rowNumber: row.rowNumber,
      action,
      name: row.fullName,
      creatorCode: creatorId ? (index.codeById.get(creatorId) ?? row.creatorCode) : null,
      creatorId,
      matchedBy,
      platforms: row.platforms.map((platform) => platform.platform),
    })
  }

  const issues = [...parsed.issues, ...rejected].sort((a, b) => a.rowNumber - b.rowNumber)

  // A row rejected outright is invalid. A row that imported minus one half-filled platform
  // block is reported too, but it is not counted as invalid because it did import.
  const invalidCount = issues.filter((issue) => !issue.problem.startsWith("Imported without")).length

  return {
    totalRows: parsed.totalRows,
    newCount,
    updateCount,
    invalidCount,
    plans,
    issues,
    headers: parsed.headers,
    unknownColumns: parsed.unknownColumns,
  }
}

export async function buildImportPlan(parsed: Parameters<typeof planImport>[0]): Promise<ImportPlan> {
  const supabase = await client()
  return planImport(parsed, await existingIndex(supabase))
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size))
  return out
}

/** Only writes keys whose value was actually supplied, so an update never blanks known data. */
function defined(record: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== null && value !== undefined))
}

export type ImportOutcome = {
  importId: string
  totalRows: number
  created: number
  updated: number
  invalid: number
  skipped: number
}

/**
 * Applies the plan. Child rows are upserted in batches; creator rows are inserted in batches
 * for new creators and updated individually for existing ones, because an update must not
 * overwrite fields the CSV left blank.
 */
export async function executeImport(
  parsed: { valid: ParsedCreator[]; issues: RowIssue[]; headers: string[] },
  plan: ImportPlan,
  actor: { id: string; name: string },
  filename: string
): Promise<ImportOutcome> {
  const supabase = await client()
  const planByRow = new Map(plan.plans.map((entry) => [entry.rowNumber, entry] as const))

  const creatorInserts: Record<string, unknown>[] = []
  const targetByRow = new Map<number, string>()
  let created = 0
  let updated = 0
  let skipped = 0

  // Rows the planner rejected are already reported as invalid, so they are not also counted
  // as skipped. skipped therefore only ever covers a row the plan did not account for at all.
  const rejectedRows = new Set(plan.issues.map((issue) => issue.rowNumber))

  for (const row of parsed.valid) {
    const entry = planByRow.get(row.rowNumber)
    if (!entry) {
      if (!rejectedRows.has(row.rowNumber)) skipped += 1
      continue
    }
    if (entry.action === "new" && !entry.creatorId) {
      const id = crypto.randomUUID()
      targetByRow.set(row.rowNumber, id)
      creatorInserts.push(creatorInsert(id, row))
      created += 1
    } else if (entry.creatorId) {
      targetByRow.set(row.rowNumber, entry.creatorId)
      updated += 1
    }
  }

  for (const batch of chunk(creatorInserts, 200)) {
    const { error } = await supabase.from("creators").insert(batch)
    if (error) throw new Error(`creators insert: ${error.message}`)
  }

  // Updates are per creator so blank CSV cells leave existing values intact.
  for (const row of parsed.valid) {
    const entry = planByRow.get(row.rowNumber)
    if (!entry?.creatorId) continue
    const patch = defined(creatorUpdate(row))
    if (!Object.keys(patch).length) continue
    const { error } = await supabase
      .from("creators")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", entry.creatorId)
    if (error) throw new Error(`creators update: ${error.message}`)
  }

  const platformRows: Record<string, unknown>[] = []
  const audienceRows: Record<string, unknown>[] = []
  const rateRows: Record<string, unknown>[] = []
  const availabilityRows: Record<string, unknown>[] = []
  const contactRows: Record<string, unknown>[] = []
  const internalRows: Record<string, unknown>[] = []
  const metricRows: Record<string, unknown>[] = []

  for (const row of parsed.valid) {
    const creatorId = targetByRow.get(row.rowNumber)
    if (!creatorId) continue
    const primary = primaryPlatform(row)
    for (const platform of row.platforms) {
      // YouTube counts subscribers, the others count followers. The CSV already separates
      // them by column name; the database keeps them apart too, so a sort by followers never
      // silently ranks a subscriber count alongside them.
      const isYouTube = platform.platform === "youtube"
      platformRows.push({
        creator_id: creatorId,
        platform: platform.platform,
        channel_name: platform.channelName,
        url: platform.url,
        followers: isYouTube ? null : platform.followers,
        subscribers: isYouTube ? platform.followers : null,
        average_views: platform.averageViews,
        average_likes: platform.averageLikes,
        engagement_rate: platform.engagementRate,
        is_primary: platform.platform === primary?.platform,
        updated_at: new Date().toISOString(),
      })
    }
    if (hasAny(row.audience)) {
      audienceRows.push({
        creator_id: creatorId,
        gender_male_pct: row.audience.genderMalePct,
        gender_female_pct: row.audience.genderFemalePct,
        age_13_17_pct: row.audience.age13to17Pct,
        age_18_24_pct: row.audience.age18to24Pct,
        age_25_34_pct: row.audience.age25to34Pct,
        age_35_44_pct: row.audience.age35to44Pct,
        age_45_plus_pct: row.audience.age45PlusPct,
        top_cities: row.audience.topCities,
        top_states: row.audience.topStates,
        top_countries: row.audience.topCountries,
        languages: row.audience.languages,
        interests: row.audience.interests,
        updated_at: new Date().toISOString(),
      })
    }
    if (hasAny(row.rates)) {
      rateRows.push({
        creator_id: creatorId,
        reel_rate: row.rates.reelRate,
        story_rate: row.rates.storyRate,
        post_rate: row.rates.postRate,
        youtube_video_rate: row.rates.youtubeVideoRate,
        youtube_short_rate: row.rates.youtubeShortRate,
        bundle_rate: row.rates.bundleRate,
        affiliate_commission_preference: row.rates.affiliateCommissionPreference,
        updated_at: new Date().toISOString(),
      })
    }
    if (hasAny(row.availability)) {
      availabilityRows.push({
        creator_id: creatorId,
        turnaround_days: row.availability.turnaroundDays,
        available_for_brand_deals: row.availability.availableForBrandDeals,
        available_for_affiliate: row.availability.availableForAffiliate,
        available_for_clipping: row.availability.availableForClipping,
        updated_at: new Date().toISOString(),
      })
    }
    if (row.email || row.phone || row.dateOfBirth) {
      contactRows.push({
        creator_id: creatorId,
        email: row.email,
        phone: row.phone,
        date_of_birth: row.dateOfBirth,
        updated_at: new Date().toISOString(),
      })
    }
    if (hasAny(row.internal)) {
      internalRows.push(
        defined({
          creator_id: creatorId,
          source: row.internal.source,
          relationship_owner: row.internal.relationshipOwner,
          internal_notes: row.internal.internalNotes,
          internal_rating: row.internal.internalRating,
          blacklisted: row.internal.blacklisted,
          blacklist_reason: row.internal.blacklistReason,
          updated_at: new Date().toISOString(),
        })
      )
    }
    // creator_metrics drives brand discovery and matching, so a row is only written when a
    // follower count exists. Creators without one stay admin-only until enriched, rather
    // than entering discovery with an invented follower band.
    const followers = bestFollowers(row)
    if (followers != null) {
      metricRows.push({
        creator_id: creatorId,
        followers,
        average_views: primary?.averageViews ?? 0,
        engagement_rate: primary?.engagementRate ?? 0,
        audience_age: dominantAge(row) ?? "",
        audience_age_mix: ageMix(row),
        audience_gender: genderMix(row),
        audience_geography: geography(row),
        average_video_duration_sec: 0,
        estimated_rate_min: row.rates.reelRate,
        estimated_rate_max: row.rates.bundleRate ?? row.rates.reelRate,
        rate_currency: row.rates.reelRate != null ? "INR" : null,
      })
    }
  }

  const upserts: [string, Record<string, unknown>[], string][] = [
    ["creator_platforms", platformRows, "creator_id,platform"],
    ["creator_audience", audienceRows, "creator_id"],
    ["creator_rates", rateRows, "creator_id"],
    ["creator_availability", availabilityRows, "creator_id"],
    ["creator_contacts", contactRows, "creator_id"],
    ["creator_internal", internalRows, "creator_id"],
    ["creator_metrics", metricRows, "creator_id"],
  ]
  for (const [table, rows, onConflict] of upserts) {
    for (const batch of chunk(rows, 200)) {
      const { error } = await supabase.from(table).upsert(batch, { onConflict })
      if (error) throw new Error(`${table} upsert: ${error.message}`)
    }
  }

  const { data: importRow, error: importError } = await supabase
    .from("creator_imports")
    .insert({
      filename,
      uploaded_by: actor.id,
      uploaded_by_name: actor.name,
      total_rows: plan.totalRows,
      created_count: created,
      updated_count: updated,
      invalid_count: plan.invalidCount,
      skipped_count: skipped,
      status: "completed",
    })
    .select("id")
    .single()
  if (importError) throw new Error(`creator_imports: ${importError.message}`)

  const importId = String((importRow as { id: string }).id)
  // plan.issues rather than parsed.issues: the planner adds the rows it rejected because no
  // existing creator matched them, and those belong in the stored record too.
  const issueRows = plan.issues.map((issue) => ({
    import_id: importId,
    row_number: issue.rowNumber,
    creator_name: issue.creatorName,
    problem: issue.problem,
    raw: issue.cells,
  }))
  for (const batch of chunk(issueRows, 200)) {
    const { error } = await supabase.from("creator_import_issues").insert(batch)
    if (error) throw new Error(`creator_import_issues: ${error.message}`)
  }

  await supabase.from("admin_events").insert({
    actor_id: actor.id,
    actor_name: actor.name,
    action: "creator_import",
    target_type: "creator_import",
    target_id: importId,
    detail: { filename, created, updated, invalid: plan.invalidCount },
  })

  return {
    importId,
    totalRows: plan.totalRows,
    created,
    updated,
    invalid: plan.invalidCount,
    skipped,
  }
}

function hasAny(record: Record<string, unknown>): boolean {
  return Object.values(record).some((value) =>
    Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined
  )
}

function primaryPlatform(row: ParsedCreator) {
  const withFollowers = row.platforms.filter((platform) => platform.followers != null)
  if (withFollowers.length) {
    return withFollowers.reduce((best, platform) =>
      (platform.followers ?? 0) > (best.followers ?? 0) ? platform : best
    )
  }
  for (const platform of SUPPORTED_PLATFORMS) {
    const found = row.platforms.find((entry) => entry.platform === platform)
    if (found) return found
  }
  return row.platforms[0] ?? null
}

function bestFollowers(row: ParsedCreator): number | null {
  const values = row.platforms.map((platform) => platform.followers).filter((value): value is number => value != null)
  return values.length ? Math.max(...values) : null
}

function dominantAge(row: ParsedCreator): string | null {
  const buckets: [string, number | null][] = [
    ["13-17", row.audience.age13to17Pct],
    ["18-24", row.audience.age18to24Pct],
    ["25-34", row.audience.age25to34Pct],
    ["35-44", row.audience.age35to44Pct],
    ["45+", row.audience.age45PlusPct],
  ]
  const present = buckets.filter((entry): entry is [string, number] => entry[1] != null)
  if (!present.length) return null
  return present.reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0]
}

function ageMix(row: ParsedCreator): Record<string, number> {
  const mix: Record<string, number> = {}
  const buckets: [string, number | null][] = [
    ["13-17", row.audience.age13to17Pct],
    ["18-24", row.audience.age18to24Pct],
    ["25-34", row.audience.age25to34Pct],
    ["35-44", row.audience.age35to44Pct],
    ["45+", row.audience.age45PlusPct],
  ]
  for (const [label, value] of buckets) if (value != null) mix[label] = value
  return mix
}

function genderMix(row: ParsedCreator): Record<string, number> {
  const mix: Record<string, number> = {}
  if (row.audience.genderFemalePct != null) mix.female = row.audience.genderFemalePct
  if (row.audience.genderMalePct != null) mix.male = row.audience.genderMalePct
  return mix
}

function geography(row: ParsedCreator): { country: string; percent: number }[] {
  // Percentages per country are not part of the template, so only the names are recorded.
  return row.audience.topCountries.map((country) => ({ country, percent: 0 }))
}

function creatorInsert(id: string, row: ParsedCreator): Record<string, unknown> {
  const primary = primaryPlatform(row)
  const followers = bestFollowers(row)
  return {
    id,
    creator_code: row.creatorCode ?? null,
    name: row.fullName,
    handle: primary ? normaliseHandle(primary.channelName) : "",
    platform: primary?.platform ?? "instagram",
    country: row.country ?? "",
    state: row.state ?? "",
    city: row.city ?? "",
    niche: row.niche ?? row.primaryCategory ?? "",
    primary_category: row.primaryCategory ?? row.niche ?? "",
    secondary_categories: row.secondaryCategories,
    content_types: row.contentTypes,
    sub_niches: row.secondaryCategories,
    // Left empty when no follower count is known rather than guessed at.
    tier: followers != null ? tierForFollowers(followers) : "",
    languages: row.languages,
    content_formats: row.contentTypes,
    creator_type: row.creatorType ?? "",
    previous_categories: [],
    gender: row.gender,
    bio: row.bio ?? "",
    status: row.internal.creatorStatus ?? "active",
    verification_status: row.internal.verificationStatus ?? "unverified",
    is_demo: false,
  }
}

/**
 * The update patch omits anything the CSV left blank. handle and platform are deliberately
 * excluded: they are the legacy primary-platform columns that brand discovery and the
 * unique (handle, platform) constraint depend on, so a re-import never moves them.
 */
function creatorUpdate(row: ParsedCreator): Record<string, unknown> {
  const followers = bestFollowers(row)
  return {
    name: row.fullName,
    country: row.country,
    state: row.state,
    city: row.city,
    niche: row.niche ?? row.primaryCategory,
    primary_category: row.primaryCategory ?? row.niche,
    secondary_categories: row.secondaryCategories.length ? row.secondaryCategories : null,
    content_types: row.contentTypes.length ? row.contentTypes : null,
    tier: followers != null ? tierForFollowers(followers) : null,
    languages: row.languages.length ? row.languages : null,
    content_formats: row.contentTypes.length ? row.contentTypes : null,
    creator_type: row.creatorType,
    gender: row.gender,
    bio: row.bio,
    status: row.internal.creatorStatus,
    verification_status: row.internal.verificationStatus,
  }
}

export type CreatorPerformanceRow = {
  creatorId: string
  creatorCode: string
  name: string
  records: number
  campaigns: number
  views: number | null
  engagement: number | null
  engagementRate: number | null
  conversions: number | null
  revenue: number | null
  spend: number | null
  repeatSelections: number
  lastPublishedAt: string | null
}

export type CreatorPerformanceOverview = {
  creators: number
  withData: number
  rows: CreatorPerformanceRow[]
  platforms: { key: string; records: number; views: number | null; engagementRate: number | null }[]
  categories: { key: string; records: number; views: number | null; engagementRate: number | null }[]
  contentTypes: { key: string; records: number; views: number | null; engagementRate: number | null }[]
  totals: CreatorPerformanceSummary["totals"] & { campaigns: number; records: number }
}

/**
 * Aggregates whatever the campaign systems have written to creator_performance.
 *
 * Every figure is a sum or an average of stored rows. Nothing is modelled or estimated, so a
 * creator with no completed campaign contributes nothing and the page says so instead of
 * showing zero as though it were a measurement.
 *
 * Only the performance table is read in full; creator names are then fetched for the creators
 * that actually appear in it, rather than the whole network.
 */
export async function creatorPerformanceOverview(): Promise<CreatorPerformanceOverview> {
  const supabase = await client()
  const [{ count: creatorCount }, performance] = await Promise.all([
    supabase.from("creators").select("id", { count: "exact", head: true }),
    selectAll<Record<string, unknown>>(supabase, "creator_performance", "*"),
  ])

  const creatorIds = [...new Set(performance.map((row) => String(row.creator_id)))]
  const nameById = new Map<string, string>()
  const codeById = new Map<string, string>()
  for (const batch of chunk(creatorIds, 200)) {
    const { data } = await supabase.from("creators").select("id, creator_code, name").in("id", batch)
    for (const row of (data ?? []) as Record<string, unknown>[]) {
      nameById.set(String(row.id), String(row.name ?? ""))
      codeById.set(String(row.id), String(row.creator_code ?? ""))
    }
  }

  const records = performance.map((row) => performanceRecord(row))
  const summary = summarisePerformance(records)

  // records is mapped one to one from performance, so the row at the same index carries the
  // creator id that PerformanceRecord itself does not hold.
  const byCreator = new Map<string, PerformanceRecord[]>()
  records.forEach((record, index) => {
    const creatorId = String(performance[index].creator_id ?? "")
    const list = byCreator.get(creatorId) ?? []
    list.push(record)
    byCreator.set(creatorId, list)
  })

  const sum = (values: (number | null)[]) => {
    const present = values.filter((value): value is number => value != null)
    return present.length ? present.reduce((total, value) => total + value, 0) : null
  }
  const mean = (values: (number | null)[]) => {
    const present = values.filter((value): value is number => value != null)
    return present.length ? present.reduce((total, value) => total + value, 0) / present.length : null
  }

  const rows: CreatorPerformanceRow[] = [...byCreator.entries()]
    .map(([creatorId, list]) => ({
      creatorId,
      creatorCode: codeById.get(creatorId) ?? "",
      name: nameById.get(creatorId) ?? "",
      records: list.length,
      campaigns: new Set(list.map((record) => record.campaignId).filter(Boolean)).size,
      views: sum(list.map((record) => record.views)),
      engagement: sum(list.map((record) => record.engagement)),
      engagementRate: mean(list.map((record) => record.engagementRate)),
      conversions: sum(list.map((record) => record.conversions)),
      revenue: sum(list.map((record) => record.revenue)),
      spend: sum(list.map((record) => record.spend)),
      repeatSelections: list.filter((record) => record.repeatSelection).length,
      lastPublishedAt:
        list
          .map((record) => record.publishedAt)
          .filter((value): value is string => Boolean(value))
          .sort()
          .pop() ?? null,
    }))
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || a.name.localeCompare(b.name))

  const slim = (groups: CreatorPerformanceSummary["byPlatform"]) =>
    groups.map((group) => ({
      key: group.key,
      records: group.records,
      views: group.views,
      engagementRate: group.engagementRate,
    }))

  return {
    creators: creatorCount ?? 0,
    withData: rows.length,
    rows,
    platforms: slim(summary.byPlatform),
    categories: slim(summary.byCategory),
    contentTypes: slim(summary.byContentType),
    totals: { ...summary.totals, campaigns: summary.campaigns, records: summary.records },
  }
}

export async function importHistory() {
  const supabase = await client()
  const { data, error } = await supabase
    .from("creator_imports")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100)
  if (error) throw new Error(`creator_imports: ${error.message}`)
  return (data ?? []) as Record<string, unknown>[]
}

export async function importDetail(importId: string) {
  const supabase = await client()
  const [record, issues] = await Promise.all([
    supabase.from("creator_imports").select("*").eq("id", importId).maybeSingle(),
    supabase.from("creator_import_issues").select("*").eq("import_id", importId).order("row_number"),
  ])
  if (!record.data) return null
  return {
    record: record.data as Record<string, unknown>,
    issues: (issues.data ?? []) as Record<string, unknown>[],
  }
}
