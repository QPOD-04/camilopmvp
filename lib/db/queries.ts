import { cache } from "react"
import type { SupabaseClient } from "@supabase/supabase-js"
import { scoreCreator } from "@/lib/matching/score"
import { toPublicUser } from "@/lib/db/mutations"
import { createSupabaseServer } from "@/lib/supabase/server"
import type { CampaignStrategy, CreatorView, Plan } from "@/lib/domain/types"
import {
  mapAccount,
  mapBrand,
  mapCampaign,
  mapCreator,
  mapLink,
  mapMetric,
  mapRequest,
  mapTransaction,
  mapUser,
} from "@/lib/db/map"

async function db() {
  const supabase = await createSupabaseServer()
  if (!supabase) throw new Error("Supabase is not configured.")
  return supabase
}

function rows<T>(data: T[] | null, error: { message: string } | null, label: string) {
  if (error) throw new Error(`${label}: ${error.message}`)
  return data ?? []
}

function strategyFrom(row: Record<string, unknown>) {
  const nested = row.campaign_strategies
  const list = Array.isArray(nested) ? nested : nested ? [nested] : []
  const payload = (list[0] as { payload?: CampaignStrategy } | undefined)?.payload ?? null
  return mapCampaign(row, payload)
}

// Rolls an expired 30-day cycle for the signed-in account. Balances only change in the
// database (see supabase/migrations/0008_security_hardening.sql).
async function refreshCredits(supabase: SupabaseClient) {
  const result = await supabase.rpc("refresh_my_credits")
  if (result.error) console.error("[credits] refresh failed", result.error.message)
}

export const creditAccount = cache(async (userId: string) => {
  const supabase = await db()
  await refreshCredits(supabase)
  const result = await supabase.from("credit_accounts").select("*").eq("user_id", userId).maybeSingle()
  if (result.error) throw new Error(result.error.message)
  return result.data ? mapAccount(result.data as Record<string, unknown>) : null
})

export async function creditSummary(userId: string) {
  const supabase = await db()
  await refreshCredits(supabase)
  const [accountResult, transactionResult] = await Promise.all([
    supabase.from("credit_accounts").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("credit_transactions").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
  ])
  if (accountResult.error) throw new Error(accountResult.error.message)
  const account = accountResult.data ? mapAccount(accountResult.data as Record<string, unknown>) : null
  const transactions = rows(transactionResult.data, transactionResult.error, "credit_transactions").map((row) =>
    mapTransaction(row as Record<string, unknown>),
  )
  let plan: Plan | null = null
  if (account) {
    const planResult = await supabase.from("plans").select("*").eq("id", account.planId).maybeSingle()
    if (planResult.error) throw new Error(planResult.error.message)
    if (planResult.data) {
      const row = planResult.data as Record<string, unknown>
      plan = {
        id: String(row.id),
        name: String(row.name ?? ""),
        monthlyCredits: Number(row.monthly_credits ?? 0),
        priceMonthly: row.price_monthly == null ? null : Number(row.price_monthly),
        currency: row.currency === "USD" || row.currency === "INR" ? row.currency : null,
        billingProvider: row.billing_provider ? String(row.billing_provider) : null,
        active: Boolean(row.active),
        description: String(row.description ?? ""),
      }
    }
  }
  return { account, transactions, plan, plans: plan ? [plan] : [] }
}

async function userCampaigns(supabase: SupabaseClient, userId: string) {
  const result = await supabase
    .from("campaigns")
    .select("*, campaign_strategies(payload)")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
  return rows(result.data, result.error, "campaigns").map((row) => strategyFrom(row as Record<string, unknown>))
}

export async function campaignList(userId: string) {
  return userCampaigns(await db(), userId)
}

export async function brandFor(userId: string) {
  const supabase = await db()
  const result = await supabase.from("brands").select("*").eq("user_id", userId).maybeSingle()
  if (result.error) throw new Error(result.error.message)
  return result.data ? mapBrand(result.data as Record<string, unknown>) : null
}

export async function dashboardData(userId: string) {
  const supabase = await db()
  const [campaigns, brandResult, account, requestsResult, activatedResult] = await Promise.all([
    userCampaigns(supabase, userId),
    supabase.from("brands").select("*").eq("user_id", userId).maybeSingle(),
    creditAccount(userId),
    supabase.from("managed_requests").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase
      .from("campaign_creators")
      .select("id, campaigns!inner(user_id)")
      .eq("relationship", "activated")
      .eq("campaigns.user_id", userId),
  ])
  if (brandResult.error) throw new Error(brandResult.error.message)
  const requests = rows(requestsResult.data, requestsResult.error, "managed_requests").map((row) =>
    mapRequest(row as Record<string, unknown>),
  )
  if (activatedResult.error) throw new Error(activatedResult.error.message)
  return {
    campaigns,
    requests,
    brand: brandResult.data ? mapBrand(brandResult.data as Record<string, unknown>) : null,
    credits: account,
    activeCreatorCount: activatedResult.data?.length ?? 0,
  }
}

async function creatorCatalog(supabase: SupabaseClient, includeArchived: boolean) {
  const creatorQuery = supabase.from("creators").select("*")
  const [creatorResult, metricResult, tagResult] = await Promise.all([
    includeArchived ? creatorQuery : creatorQuery.eq("status", "active"),
    supabase.from("creator_metrics").select("*"),
    supabase.from("creator_tags").select("creator_id, tag"),
  ])
  const tags = new Map<string, string[]>()
  for (const row of rows(tagResult.data, tagResult.error, "creator_tags") as { creator_id: string; tag: string }[]) {
    const list = tags.get(row.creator_id) ?? []
    list.push(row.tag)
    tags.set(row.creator_id, list)
  }
  const metrics = new Map(
    rows(metricResult.data, metricResult.error, "creator_metrics").map((row) => {
      const metric = mapMetric(row as Record<string, unknown>)
      return [metric.creatorId, metric] as const
    }),
  )
  return rows(creatorResult.data, creatorResult.error, "creators")
    .map((row) => {
      const creator = mapCreator(row as Record<string, unknown>, tags.get(String((row as { id: string }).id)) ?? [])
      const metric = metrics.get(creator.id)
      if (!metric) return null
      return { ...creator, metrics: metric }
    })
    .filter((creator): creator is CreatorView => Boolean(creator))
}

export async function creatorDirectory(userId: string) {
  const supabase = await db()
  const [creators, savedResult, campaigns] = await Promise.all([
    creatorCatalog(supabase, false),
    supabase.from("creator_shortlists").select("creator_id").eq("user_id", userId),
    userCampaigns(supabase, userId),
  ])
  const savedIds = rows(savedResult.data, savedResult.error, "creator_shortlists").map((row) =>
    String((row as { creator_id: string }).creator_id),
  )
  return { creators, savedIds, campaigns: campaigns.filter((campaign) => campaign.strategy) }
}

export async function creatorProfile(userId: string, creatorId: string) {
  const supabase = await db()
  const [catalog, savedResult, campaigns, linkResult, roleResult] = await Promise.all([
    creatorCatalog(supabase, true),
    supabase.from("creator_shortlists").select("id").eq("user_id", userId).eq("creator_id", creatorId).maybeSingle(),
    userCampaigns(supabase, userId),
    supabase.from("campaign_creators").select("*").eq("creator_id", creatorId).eq("visibility", "published"),
    supabase.from("users").select("role").eq("id", userId).maybeSingle(),
  ])
  const creator = catalog.find((item) => item.id === creatorId) ?? null
  if (!creator || (creator.status !== "active" && roleResult.data?.role !== "admin")) return null
  const links = rows(linkResult.data, linkResult.error, "campaign_creators").map((row) => mapLink(row as Record<string, unknown>))
  return {
    creator,
    saved: Boolean(savedResult.data),
    campaigns: campaigns.map((campaign) => ({
      campaign,
      link: links.find((link) => link.campaignId === campaign.id) ?? null,
    })),
  }
}

export async function campaignDetail(userId: string, campaignId: string, admin = false) {
  const supabase = await db()
  const campaignResult = await supabase
    .from("campaigns")
    .select("*, campaign_strategies(payload)")
    .eq("id", campaignId)
    .maybeSingle()
  if (campaignResult.error) throw new Error(campaignResult.error.message)
  if (!campaignResult.data) return null
  const campaign = strategyFrom(campaignResult.data as Record<string, unknown>)
  if (!admin && campaign.userId !== userId) return null
  const [brandResult, ownerResult, linkResult, requestResult, savedResult, catalog] = await Promise.all([
    supabase.from("brands").select("*").eq("id", campaign.brandId).maybeSingle(),
    supabase.from("users").select("*").eq("id", campaign.userId).maybeSingle(),
    supabase.from("campaign_creators").select("*").eq("campaign_id", campaign.id),
    supabase.from("managed_requests").select("*").eq("campaign_id", campaign.id),
    supabase.from("creator_shortlists").select("creator_id").eq("user_id", userId),
    creatorCatalog(supabase, true),
  ])
  if (brandResult.error) throw new Error(brandResult.error.message)
  const brand = brandResult.data ? mapBrand(brandResult.data as Record<string, unknown>) : null
  const owner = ownerResult.data ? mapUser(ownerResult.data as Record<string, unknown>) : null
  const allLinks = rows(linkResult.data, linkResult.error, "campaign_creators").map((row) => mapLink(row as Record<string, unknown>))
  const visible = allLinks.filter((link) => admin || link.visibility === "published" || link.relationship !== "recommended")
  const links = visible
    .map((link) => {
      const creator = catalog.find((item) => item.id === link.creatorId)
      if (!creator) return null
      return { link, creator, fit: link.fit }
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .sort((a, b) => b.fit.overall - a.fit.overall)
  const count = campaign.strategy?.campaignSummary.recommendedCreatorCount || campaign.requestedCreatorCount || 6
  const directory = catalog.map((creator) => {
    const link = allLinks.find((item) => item.creatorId === creator.id) ?? null
    const fit =
      link?.fit ??
      scoreCreator({
        creator,
        audience: campaign.audience,
        category: brand?.profile.category || campaign.audience.interests[0] || creator.niche,
        currency: campaign.currency,
        budget: campaign.budget || 1,
        creatorCount: count,
        strategy: campaign.strategy,
      })
    return { creator, fit, link }
  })
  return {
    campaign,
    brand,
    owner,
    links,
    heldCount: allLinks.filter((link) => link.visibility === "held").length,
    requests: rows(requestResult.data, requestResult.error, "managed_requests").map((row) => mapRequest(row as Record<string, unknown>)),
    savedIds: rows(savedResult.data, savedResult.error, "creator_shortlists").map((row) => String((row as { creator_id: string }).creator_id)),
    directory,
  }
}

export async function adminOverview() {
  const supabase = await db()
  const [users, campaigns, sourcing, requests, creators] = await Promise.all([
    supabase.from("users").select("id", { count: "exact", head: true }),
    supabase.from("campaigns").select("id", { count: "exact", head: true }),
    supabase.from("campaigns").select("id", { count: "exact", head: true }).eq("status", "creator_sourcing"),
    supabase.from("managed_requests").select("id", { count: "exact", head: true }).in("status", ["new", "reviewing"]),
    supabase.from("creators").select("id", { count: "exact", head: true }).eq("status", "active"),
  ])
  return {
    users: users.count ?? 0,
    campaigns: campaigns.count ?? 0,
    sourcing: sourcing.count ?? 0,
    requests: requests.count ?? 0,
    creators: creators.count ?? 0,
  }
}

export async function adminCampaigns() {
  const supabase = await db()
  const [campaignResult, userResult, brandResult, linkResult] = await Promise.all([
    supabase.from("campaigns").select("*, campaign_strategies(payload)").order("updated_at", { ascending: false }),
    supabase.from("users").select("*"),
    supabase.from("brands").select("*"),
    supabase.from("campaign_creators").select("campaign_id"),
  ])
  const users = rows(userResult.data, userResult.error, "users").map((row) => mapUser(row as Record<string, unknown>))
  const brands = rows(brandResult.data, brandResult.error, "brands").map((row) => mapBrand(row as Record<string, unknown>))
  const counts = new Map<string, number>()
  for (const row of rows(linkResult.data, linkResult.error, "campaign_creators") as { campaign_id: string }[]) {
    counts.set(row.campaign_id, (counts.get(row.campaign_id) ?? 0) + 1)
  }
  return rows(campaignResult.data, campaignResult.error, "campaigns").map((row) => {
    const campaign = strategyFrom(row as Record<string, unknown>)
    return {
      campaign,
      user: users.find((user) => user.id === campaign.userId) ?? null,
      brand: brands.find((brand) => brand.id === campaign.brandId) ?? null,
      creators: counts.get(campaign.id) ?? 0,
    }
  })
}

export async function adminUsers() {
  const supabase = await db()
  const [userResult, accountResult, campaignResult, requestResult] = await Promise.all([
    supabase.from("users").select("*").order("created_at", { ascending: false }),
    supabase.from("credit_accounts").select("*"),
    supabase.from("campaigns").select("user_id"),
    supabase.from("managed_requests").select("user_id"),
  ])
  const accounts = rows(accountResult.data, accountResult.error, "credit_accounts").map((row) => mapAccount(row as Record<string, unknown>))
  const campaignCounts = new Map<string, number>()
  for (const row of rows(campaignResult.data, campaignResult.error, "campaigns") as { user_id: string }[]) {
    campaignCounts.set(row.user_id, (campaignCounts.get(row.user_id) ?? 0) + 1)
  }
  const requestCounts = new Map<string, number>()
  for (const row of rows(requestResult.data, requestResult.error, "managed_requests") as { user_id: string }[]) {
    requestCounts.set(row.user_id, (requestCounts.get(row.user_id) ?? 0) + 1)
  }
  return rows(userResult.data, userResult.error, "users").map((row) => {
    const user = mapUser(row as Record<string, unknown>)
    return {
      user: toPublicUser(user),
      credits: accounts.find((account) => account.userId === user.id) ?? null,
      campaigns: campaignCounts.get(user.id) ?? 0,
      requests: requestCounts.get(user.id) ?? 0,
    }
  })
}

export async function adminRequests() {
  const supabase = await db()
  const [requestResult, userResult, campaignResult, noteResult] = await Promise.all([
    supabase.from("managed_requests").select("*").order("created_at", { ascending: false }),
    supabase.from("users").select("*"),
    supabase.from("campaigns").select("*, campaign_strategies(payload)"),
    supabase.from("admin_notes").select("*").eq("target_type", "request"),
  ])
  const users = rows(userResult.data, userResult.error, "users").map((row) => mapUser(row as Record<string, unknown>))
  const campaigns = rows(campaignResult.data, campaignResult.error, "campaigns").map((row) => strategyFrom(row as Record<string, unknown>))
  const notes = rows(noteResult.data, noteResult.error, "admin_notes").map((row) => {
    const record = row as Record<string, unknown>
    return {
      id: String(record.id),
      authorId: String(record.author_id),
      targetType: record.target_type as "request",
      targetId: String(record.target_id),
      body: String(record.body ?? ""),
      createdAt: record.created_at ? new Date(String(record.created_at)).toISOString() : "",
    }
  })
  return rows(requestResult.data, requestResult.error, "managed_requests").map((row) => {
    const request = mapRequest(row as Record<string, unknown>)
    return {
      request,
      user: users.find((user) => user.id === request.userId) ?? null,
      campaign: campaigns.find((campaign) => campaign.id === request.campaignId) ?? null,
      notes: notes.filter((note) => note.targetId === request.id),
    }
  })
}

export async function adminCreators() {
  return creatorCatalog(await db(), true)
}

export async function adminCreator(id: string) {
  const creators = await adminCreators()
  return creators.find((creator) => creator.id === id) ?? null
}

export async function adminNotesFor(targetType: "campaign" | "request" | "user" | "creator", targetId: string) {
  const supabase = await db()
  const result = await supabase
    .from("admin_notes")
    .select("*")
    .eq("target_type", targetType)
    .eq("target_id", targetId)
    .order("created_at", { ascending: false })
  return rows(result.data, result.error, "admin_notes").map((row) => {
    const record = row as Record<string, unknown>
    return {
      id: String(record.id),
      authorId: String(record.author_id),
      targetType,
      targetId: String(record.target_id),
      body: String(record.body ?? ""),
      createdAt: record.created_at ? new Date(String(record.created_at)).toISOString() : "",
    }
  })
}
