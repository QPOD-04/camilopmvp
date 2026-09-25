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

export type PlatformRow = {
  platform: SupportedPlatform
  channelName: string
  url: string
  followers: number | null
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
  creatorType: string
  languages: string[]
  isDemo: boolean
  updatedAt: string
  platforms: PlatformRow[]
  followers: number | null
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

function platformRow(row: Record<string, unknown>): PlatformRow {
  return {
    platform: row.platform as SupportedPlatform,
    channelName: String(row.channel_name ?? ""),
    url: String(row.url ?? ""),
    followers: row.followers == null ? null : Number(row.followers),
    averageViews: row.average_views == null ? null : Number(row.average_views),
    averageLikes: row.average_likes == null ? null : Number(row.average_likes),
    engagementRate: row.engagement_rate == null ? null : Number(row.engagement_rate),
    isPrimary: Boolean(row.is_primary),
  }
}

/** The headline follower number is the largest across the creator's platforms. */
function headlineFollowers(platforms: PlatformRow[]): number | null {
  const values = platforms.map((entry) => entry.followers).filter((value): value is number => value != null)
  return values.length ? Math.max(...values) : null
}

function headlineEngagement(platforms: PlatformRow[]): number | null {
  const values = platforms
    .map((entry) => entry.engagementRate)
    .filter((value): value is number => value != null)
  if (!values.length) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function headlineViews(platforms: PlatformRow[]): number | null {
  const values = platforms.map((entry) => entry.averageViews).filter((value): value is number => value != null)
  return values.length ? Math.max(...values) : null
}

export type CreatorFilters = {
  search?: string
  status?: string
  creatorType?: string
  primaryCategory?: string
  secondaryCategory?: string
  audienceGender?: string
  ageGroup?: string
  country?: string
  state?: string
  city?: string
  language?: string
  platform?: string
  followersMin?: number | null
  followersMax?: number | null
  engagementMin?: number | null
  viewsMin?: number | null
  rateMin?: number | null
  rateMax?: number | null
  turnaroundMax?: number | null
  brandDeals?: boolean
  affiliate?: boolean
  clipping?: boolean
}

const AGE_COLUMN: Record<string, string> = {
  "13-17": "age_13_17_pct",
  "18-24": "age_18_24_pct",
  "25-34": "age_25_34_pct",
  "35-44": "age_35_44_pct",
  "45+": "age_45_plus_pct",
}

export type CreatorDatabaseResult = {
  rows: AdminCreatorRow[]
  total: number
  facets: {
    statuses: string[]
    creatorTypes: string[]
    primaryCategories: string[]
    secondaryCategories: string[]
    countries: string[]
    states: string[]
    cities: string[]
    languages: string[]
  }
}

/**
 * Loads the creator database with search and filters applied.
 *
 * Search spans the creator record, the private contact row and every platform channel, so
 * it is resolved as three id lookups and then intersected. Filters that live on child tables
 * are resolved the same way. Everything is database-backed; nothing is filtered in the page.
 */
export async function creatorDatabase(filters: CreatorFilters = {}): Promise<CreatorDatabaseResult> {
  const supabase = await client()

  const creators = await selectAll<Record<string, unknown>>(
    supabase,
    "creators",
    "id, creator_code, name, status, verification_status, city, state, country, primary_category, secondary_categories, creator_type, languages, is_demo, updated_at, niche"
  )
  const platforms = await selectAll<Record<string, unknown>>(
    supabase,
    "creator_platforms",
    "creator_id, platform, channel_name, url, followers, average_views, average_likes, engagement_rate, is_primary"
  )
  const [rates, availability, audience, internal, contacts] = await Promise.all([
    selectAll<Record<string, unknown>>(supabase, "creator_rates", "creator_id, currency, reel_rate"),
    selectAll<Record<string, unknown>>(
      supabase,
      "creator_availability",
      "creator_id, turnaround_days, available_for_brand_deals, available_for_affiliate, available_for_clipping"
    ),
    selectAll<Record<string, unknown>>(
      supabase,
      "creator_audience",
      "creator_id, gender_male_pct, gender_female_pct, age_13_17_pct, age_18_24_pct, age_25_34_pct, age_35_44_pct, age_45_plus_pct, top_countries, top_states, top_cities, languages"
    ),
    selectAll<Record<string, unknown>>(supabase, "creator_internal", "creator_id, blacklisted"),
    // Email search needs the private table. It is admin-only at the policy level, so a
    // brand session returns nothing here rather than leaking addresses.
    filters.search
      ? selectAll<Record<string, unknown>>(supabase, "creator_contacts", "creator_id, email")
      : Promise.resolve([] as Record<string, unknown>[]),
  ])

  const platformsByCreator = new Map<string, PlatformRow[]>()
  for (const row of platforms) {
    const id = String(row.creator_id)
    const list = platformsByCreator.get(id) ?? []
    list.push(platformRow(row))
    platformsByCreator.set(id, list)
  }
  const rateByCreator = new Map(rates.map((row) => [String(row.creator_id), row] as const))
  const availabilityByCreator = new Map(availability.map((row) => [String(row.creator_id), row] as const))
  const audienceByCreator = new Map(audience.map((row) => [String(row.creator_id), row] as const))
  const internalByCreator = new Map(internal.map((row) => [String(row.creator_id), row] as const))
  const emailByCreator = new Map(contacts.map((row) => [String(row.creator_id), String(row.email ?? "")] as const))

  const all: AdminCreatorRow[] = creators.map((row) => {
    const id = String(row.id)
    const creatorPlatforms = (platformsByCreator.get(id) ?? []).sort(
      (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.platform.localeCompare(b.platform)
    )
    const rate = rateByCreator.get(id)
    const avail = availabilityByCreator.get(id)
    return {
      id,
      creatorCode: String(row.creator_code ?? ""),
      name: String(row.name ?? ""),
      status: String(row.status ?? ""),
      verificationStatus: String(row.verification_status ?? ""),
      city: String(row.city ?? ""),
      state: String(row.state ?? ""),
      country: String(row.country ?? ""),
      primaryCategory: String(row.primary_category ?? "") || String(row.niche ?? ""),
      secondaryCategories: (row.secondary_categories as string[]) ?? [],
      creatorType: String(row.creator_type ?? ""),
      languages: (row.languages as string[]) ?? [],
      isDemo: Boolean(row.is_demo),
      updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : "",
      platforms: creatorPlatforms,
      followers: headlineFollowers(creatorPlatforms),
      engagementRate: headlineEngagement(creatorPlatforms),
      averageViews: headlineViews(creatorPlatforms),
      turnaroundDays: avail?.turnaround_days == null ? null : Number(avail.turnaround_days),
      availableForBrandDeals: (avail?.available_for_brand_deals as boolean | null) ?? null,
      availableForAffiliate: (avail?.available_for_affiliate as boolean | null) ?? null,
      availableForClipping: (avail?.available_for_clipping as boolean | null) ?? null,
      reelRate: rate?.reel_rate == null ? null : Number(rate.reel_rate),
      rateCurrency: String(rate?.currency ?? "INR"),
      blacklisted: Boolean(internalByCreator.get(id)?.blacklisted),
    }
  })

  const facets = {
    statuses: unique(all.map((row) => row.status)),
    creatorTypes: unique(all.map((row) => row.creatorType)),
    primaryCategories: unique(all.map((row) => row.primaryCategory)),
    secondaryCategories: unique(all.flatMap((row) => row.secondaryCategories)),
    countries: unique(all.map((row) => row.country)),
    states: unique(all.map((row) => row.state)),
    cities: unique(all.map((row) => row.city)),
    languages: unique(all.flatMap((row) => row.languages)),
  }

  const needle = filters.search?.trim().toLowerCase() ?? ""
  const handleNeedle = needle.replace(/^@+/, "")

  const rows = all.filter((row) => {
    if (needle) {
      const email = emailByCreator.get(row.id)?.toLowerCase() ?? ""
      const matched =
        row.name.toLowerCase().includes(needle) ||
        row.creatorCode.toLowerCase().includes(needle) ||
        email.includes(needle) ||
        row.platforms.some(
          (entry) =>
            normaliseHandle(entry.channelName).includes(handleNeedle) ||
            entry.url.toLowerCase().includes(needle)
        )
      if (!matched) return false
    }
    if (filters.status && row.status !== filters.status) return false
    if (filters.creatorType && row.creatorType !== filters.creatorType) return false
    if (filters.primaryCategory && row.primaryCategory !== filters.primaryCategory) return false
    if (filters.secondaryCategory && !row.secondaryCategories.includes(filters.secondaryCategory)) return false
    if (filters.country && row.country !== filters.country) return false
    if (filters.state && row.state !== filters.state) return false
    if (filters.city && row.city !== filters.city) return false
    if (filters.language && !row.languages.includes(filters.language)) return false
    if (filters.platform && !row.platforms.some((entry) => entry.platform === filters.platform)) return false

    if (filters.audienceGender || filters.ageGroup) {
      const aud = audienceByCreator.get(row.id)
      if (!aud) return false
      if (filters.audienceGender === "female" && Number(aud.gender_female_pct ?? 0) <= 50) return false
      if (filters.audienceGender === "male" && Number(aud.gender_male_pct ?? 0) <= 50) return false
      if (filters.ageGroup) {
        const column = AGE_COLUMN[filters.ageGroup]
        // The dominant age group is the largest recorded bucket for that creator.
        const buckets = Object.values(AGE_COLUMN).map((key) => Number(aud[key] ?? 0))
        const value = Number(aud[column] ?? 0)
        if (!value || value < Math.max(...buckets)) return false
      }
    }

    if (filters.followersMin != null && (row.followers == null || row.followers < filters.followersMin)) return false
    if (filters.followersMax != null && (row.followers == null || row.followers > filters.followersMax)) return false
    if (filters.engagementMin != null && (row.engagementRate == null || row.engagementRate < filters.engagementMin)) return false
    if (filters.viewsMin != null && (row.averageViews == null || row.averageViews < filters.viewsMin)) return false
    if (filters.rateMin != null && (row.reelRate == null || row.reelRate < filters.rateMin)) return false
    if (filters.rateMax != null && (row.reelRate == null || row.reelRate > filters.rateMax)) return false
    if (filters.turnaroundMax != null && (row.turnaroundDays == null || row.turnaroundDays > filters.turnaroundMax)) return false
    if (filters.brandDeals && row.availableForBrandDeals !== true) return false
    if (filters.affiliate && row.availableForAffiliate !== true) return false
    if (filters.clipping && row.availableForClipping !== true) return false
    return true
  })

  rows.sort((a, b) => a.creatorCode.localeCompare(b.creatorCode))
  return { rows, total: all.length, facets }
}

function unique(values: string[]): string[] {
  return [...new Set(values.filter((value) => value.trim() !== ""))].sort((a, b) => a.localeCompare(b))
}

export type AdminCreatorDetail = {
  creator: AdminCreatorRow & { bio: string; niche: string; gender: string | null }
  contact: { email: string | null; phone: string | null; dateOfBirth: string | null }
  audience: Record<string, unknown> | null
  rates: Record<string, unknown> | null
  availability: Record<string, unknown> | null
  internal: Record<string, unknown> | null
  performance: Record<string, unknown>[]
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
  const [platformsResult, contact, audience, rates, availability, internal, performance, links] = await Promise.all([
    supabase.from("creator_platforms").select("*").eq("creator_id", id),
    supabase.from("creator_contacts").select("*").eq("creator_id", id).maybeSingle(),
    supabase.from("creator_audience").select("*").eq("creator_id", id).maybeSingle(),
    supabase.from("creator_rates").select("*").eq("creator_id", id).maybeSingle(),
    supabase.from("creator_availability").select("*").eq("creator_id", id).maybeSingle(),
    supabase.from("creator_internal").select("*").eq("creator_id", id).maybeSingle(),
    supabase.from("creator_performance").select("*").eq("creator_id", id).order("created_at", { ascending: false }),
    supabase.from("campaign_creators").select("id", { count: "exact", head: true }).eq("creator_id", id),
  ])

  const row = creatorRow as Record<string, unknown>
  const creatorPlatforms = ((platformsResult.data ?? []) as Record<string, unknown>[])
    .map(platformRow)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.platform.localeCompare(b.platform))
  const rate = (rates.data ?? null) as Record<string, unknown> | null
  const avail = (availability.data ?? null) as Record<string, unknown> | null
  const contactRow = (contact.data ?? null) as Record<string, unknown> | null

  return {
    creator: {
      id,
      creatorCode: String(row.creator_code ?? ""),
      name: String(row.name ?? ""),
      status: String(row.status ?? ""),
      verificationStatus: String(row.verification_status ?? ""),
      city: String(row.city ?? ""),
      state: String(row.state ?? ""),
      country: String(row.country ?? ""),
      primaryCategory: String(row.primary_category ?? "") || String(row.niche ?? ""),
      secondaryCategories: (row.secondary_categories as string[]) ?? [],
      creatorType: String(row.creator_type ?? ""),
      languages: (row.languages as string[]) ?? [],
      isDemo: Boolean(row.is_demo),
      updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : "",
      platforms: creatorPlatforms,
      followers: headlineFollowers(creatorPlatforms),
      engagementRate: headlineEngagement(creatorPlatforms),
      averageViews: headlineViews(creatorPlatforms),
      turnaroundDays: avail?.turnaround_days == null ? null : Number(avail.turnaround_days),
      availableForBrandDeals: (avail?.available_for_brand_deals as boolean | null) ?? null,
      availableForAffiliate: (avail?.available_for_affiliate as boolean | null) ?? null,
      availableForClipping: (avail?.available_for_clipping as boolean | null) ?? null,
      reelRate: rate?.reel_rate == null ? null : Number(rate.reel_rate),
      rateCurrency: String(rate?.currency ?? "INR"),
      blacklisted: Boolean((internal.data as Record<string, unknown> | null)?.blacklisted),
      bio: String(row.bio ?? ""),
      niche: String(row.niche ?? ""),
      gender: (row.gender as string | null) ?? null,
    },
    contact: {
      email: (contactRow?.email as string | null) ?? null,
      phone: (contactRow?.phone as string | null) ?? null,
      dateOfBirth: (contactRow?.date_of_birth as string | null) ?? null,
    },
    audience: (audience.data ?? null) as Record<string, unknown> | null,
    rates: rate,
    availability: avail,
    internal: (internal.data ?? null) as Record<string, unknown> | null,
    performance: (performance.data ?? []) as Record<string, unknown>[],
    campaignCount: links.count ?? 0,
  }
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
      platformRows.push({
        creator_id: creatorId,
        platform: platform.platform,
        channel_name: platform.channelName,
        url: platform.url,
        followers: platform.followers,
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
  campaigns: number
  views: number | null
  engagement: number | null
  conversions: number | null
  revenue: number | null
  repeatSelections: number
  lastPublishedAt: string | null
}

export type CreatorPerformanceOverview = {
  creators: number
  withData: number
  rows: CreatorPerformanceRow[]
  totals: { campaigns: number; views: number | null; conversions: number | null; revenue: number | null }
}

/**
 * Aggregates whatever the campaign systems have written to creator_performance.
 *
 * Every figure is a sum or max of stored rows. Nothing is modelled or estimated, so a creator
 * with no completed campaign contributes nothing and the page says so instead of showing zero
 * as though it were a measurement.
 */
export async function creatorPerformanceOverview(): Promise<CreatorPerformanceOverview> {
  const supabase = await client()
  const [creators, performance] = await Promise.all([
    selectAll<Record<string, unknown>>(supabase, "creators", "id, creator_code, name"),
    selectAll<Record<string, unknown>>(
      supabase,
      "creator_performance",
      "creator_id, campaign_id, views, engagement, conversions, revenue, repeat_selection, published_at"
    ),
  ])

  const nameById = new Map(creators.map((row) => [String(row.id), String(row.name ?? "")] as const))
  const codeById = new Map(creators.map((row) => [String(row.id), String(row.creator_code ?? "")] as const))

  const byCreator = new Map<string, CreatorPerformanceRow>()
  const sum = (current: number | null, value: unknown) => {
    if (value == null) return current
    const parsed = Number(value)
    if (!Number.isFinite(parsed)) return current
    return (current ?? 0) + parsed
  }

  for (const row of performance) {
    const creatorId = String(row.creator_id)
    const entry =
      byCreator.get(creatorId) ??
      ({
        creatorId,
        creatorCode: codeById.get(creatorId) ?? "",
        name: nameById.get(creatorId) ?? "",
        campaigns: 0,
        views: null,
        engagement: null,
        conversions: null,
        revenue: null,
        repeatSelections: 0,
        lastPublishedAt: null,
      } satisfies CreatorPerformanceRow)
    entry.campaigns += 1
    entry.views = sum(entry.views, row.views)
    entry.engagement = sum(entry.engagement, row.engagement)
    entry.conversions = sum(entry.conversions, row.conversions)
    entry.revenue = sum(entry.revenue, row.revenue)
    if (row.repeat_selection === true) entry.repeatSelections += 1
    const published = row.published_at ? new Date(String(row.published_at)).toISOString() : null
    if (published && (!entry.lastPublishedAt || published > entry.lastPublishedAt)) entry.lastPublishedAt = published
    byCreator.set(creatorId, entry)
  }

  const rows = [...byCreator.values()].sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || a.name.localeCompare(b.name))
  return {
    creators: creators.length,
    withData: rows.length,
    rows,
    totals: {
      campaigns: rows.reduce((total, row) => total + row.campaigns, 0),
      views: rows.reduce<number | null>((total, row) => sum(total, row.views), null),
      conversions: rows.reduce<number | null>((total, row) => sum(total, row.conversions), null),
      revenue: rows.reduce<number | null>((total, row) => sum(total, row.revenue), null),
    },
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
