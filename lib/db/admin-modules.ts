/**
 * Counts and logs behind the admin modules.
 *
 * Every number here is a count of rows that exist. Where a module has no storage yet the
 * function simply is not written, and the page states that the capability is not built rather
 * than showing a zero that would read as a measurement.
 */

import type { SupabaseClient } from "@supabase/supabase-js"
import { createSupabaseServer } from "@/lib/supabase/server"

async function client(): Promise<SupabaseClient> {
  const supabase = await createSupabaseServer()
  if (!supabase) throw new Error("Supabase is not available.")
  return supabase
}

type CountFilter = { column: string; equals?: string; oneOf?: string[] }

/** Row count without transferring rows. */
async function count(supabase: SupabaseClient, table: string, filters: CountFilter[] = []): Promise<number> {
  let query = supabase.from(table).select("id", { count: "exact", head: true })
  for (const filter of filters) {
    if (filter.oneOf) query = query.in(filter.column, filter.oneOf)
    else if (filter.equals !== undefined) query = query.eq(filter.column, filter.equals)
  }
  const { count: total } = await query
  return total ?? 0
}

export type AdminOverviewStats = {
  users: number
  brands: number
  campaigns: number
  campaignsSourcing: number
  campaignsLive: number
  openRequests: number
  creators: number
  creatorsDiscoverable: number
  creatorsWithEmail: number
  platformRows: number
  imports: number
  performanceRows: number
}

/**
 * The real state of the operator's data. creatorsDiscoverable counts creators with a
 * creator_metrics row, which is what brand discovery reads, so the gap between it and
 * creators is the enrichment backlog rather than an invented health score.
 */
export async function adminOverviewStats(): Promise<AdminOverviewStats> {
  const supabase = await client()
  const [
    users,
    brands,
    campaigns,
    campaignsSourcing,
    campaignsLive,
    openRequests,
    creators,
    imports,
  ] = await Promise.all([
    count(supabase, "users"),
    count(supabase, "brands"),
    count(supabase, "campaigns"),
    count(supabase, "campaigns", [{ column: "status", equals: "creator_sourcing" }]),
    count(supabase, "campaigns", [{ column: "status", equals: "active" }]),
    count(supabase, "managed_requests", [{ column: "status", oneOf: ["new", "reviewing"] }]),
    count(supabase, "creators"),
    count(supabase, "creator_imports"),
  ])

  // creator_metrics, creator_platforms, creator_contacts and creator_performance are keyed on
  // creator_id rather than id, so they are counted on that column.
  const [metrics, platforms, contacts, performance] = await Promise.all([
    supabase.from("creator_metrics").select("creator_id", { count: "exact", head: true }),
    supabase.from("creator_platforms").select("creator_id", { count: "exact", head: true }),
    supabase.from("creator_contacts").select("creator_id", { count: "exact", head: true }),
    supabase.from("creator_performance").select("creator_id", { count: "exact", head: true }),
  ])

  return {
    users,
    brands,
    campaigns,
    campaignsSourcing,
    campaignsLive,
    openRequests,
    creators,
    creatorsDiscoverable: metrics.count ?? 0,
    creatorsWithEmail: contacts.count ?? 0,
    platformRows: platforms.count ?? 0,
    imports,
    performanceRows: performance.count ?? 0,
  }
}

export type AdminEvent = {
  id: string
  actorName: string
  action: string
  targetType: string
  targetId: string
  detail: Record<string, unknown>
  createdAt: string
}

export async function adminEvents(limit = 200): Promise<AdminEvent[]> {
  const supabase = await client()
  const { data, error } = await supabase
    .from("admin_events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit)
  if (error) throw new Error(`admin_events: ${error.message}`)
  return (data ?? []).map((row) => {
    const record = row as Record<string, unknown>
    return {
      id: String(record.id),
      actorName: String(record.actor_name ?? ""),
      action: String(record.action ?? ""),
      targetType: String(record.target_type ?? ""),
      targetId: String(record.target_id ?? ""),
      detail: (record.detail as Record<string, unknown>) ?? {},
      createdAt: record.created_at ? new Date(String(record.created_at)).toISOString() : "",
    }
  })
}

export type FeatureFlag = {
  key: string
  description: string
  enabled: boolean
  updatedAt: string
}

export async function featureFlags(): Promise<FeatureFlag[]> {
  const supabase = await client()
  const { data, error } = await supabase.from("feature_flags").select("*").order("key")
  if (error) throw new Error(`feature_flags: ${error.message}`)
  return (data ?? []).map((row) => {
    const record = row as Record<string, unknown>
    return {
      key: String(record.key),
      description: String(record.description ?? ""),
      enabled: Boolean(record.enabled),
      updatedAt: record.updated_at ? new Date(String(record.updated_at)).toISOString() : "",
    }
  })
}

export type AdminBrandRow = {
  id: string
  name: string
  websiteUrl: string
  category: string
  businessModel: string
  ownerName: string
  ownerEmail: string
  companyName: string
  campaigns: number
  hasProfile: boolean
  createdAt: string
}

/**
 * Brands with their owning account and campaign count.
 *
 * The brand name and category live inside the profile JSON produced by onboarding, so they are
 * read from there and left empty when onboarding has not produced them yet.
 */
export async function adminBrands(): Promise<AdminBrandRow[]> {
  const supabase = await client()
  const [brands, users, campaigns] = await Promise.all([
    supabase.from("brands").select("*").order("created_at", { ascending: false }),
    supabase.from("users").select("id, name, email, company_name"),
    supabase.from("campaigns").select("brand_id"),
  ])
  if (brands.error) throw new Error(`brands: ${brands.error.message}`)
  const userById = new Map(
    (users.data ?? []).map((row) => {
      const record = row as Record<string, unknown>
      return [
        String(record.id),
        {
          name: String(record.name ?? ""),
          email: String(record.email ?? ""),
          companyName: String(record.company_name ?? ""),
        },
      ] as const
    })
  )
  const counts = new Map<string, number>()
  for (const row of (campaigns.data ?? []) as { brand_id: string | null }[]) {
    if (!row.brand_id) continue
    counts.set(row.brand_id, (counts.get(row.brand_id) ?? 0) + 1)
  }
  return (brands.data ?? []).map((row) => {
    const record = row as Record<string, unknown>
    const id = String(record.id)
    const profile = (record.profile ?? {}) as Record<string, unknown>
    const owner = userById.get(String(record.user_id ?? ""))
    return {
      id,
      name: String(profile.brandName ?? ""),
      websiteUrl: String(record.website_url ?? ""),
      category: String(profile.category ?? ""),
      businessModel: String(profile.businessModel ?? ""),
      ownerName: owner?.name ?? "",
      ownerEmail: owner?.email ?? "",
      companyName: owner?.companyName ?? "",
      campaigns: counts.get(id) ?? 0,
      hasProfile: Object.keys(profile).length > 0,
      createdAt: record.created_at ? new Date(String(record.created_at)).toISOString() : "",
    }
  })
}
