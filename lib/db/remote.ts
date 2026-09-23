import type { SupabaseClient } from "@supabase/supabase-js"
import type {
  AdminNote,
  Brand,
  Campaign,
  CampaignCreator,
  CampaignStrategy,
  Creator,
  CreatorMetric,
  CreatorTag,
  CreditTransaction,
  Database,
  ManagedRequest,
  User,
} from "@/lib/domain/types"
import { createSupabaseServer } from "@/lib/supabase/server"

function emptyDatabase(): Database {
  return {
    users: [],
    sessions: [],
    passwordResets: [],
    brands: [],
    campaigns: [],
    creators: [],
    creatorMetrics: [],
    creatorTags: [],
    campaignCreators: [],
    savedCreators: [],
    plans: [],
    creditAccounts: [],
    creditTransactions: [],
    managedRequests: [],
    adminNotes: [],
  }
}

function iso(value: unknown) {
  if (!value) return ""
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString()
}

function optionalIso(value: unknown) {
  if (!value) return null
  return iso(value)
}

function num(value: unknown, fallback = 0) {
  const parsed = typeof value === "number" ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function optionalNum(value: unknown) {
  if (value == null || value === "") return null
  return num(value)
}

async function rows<T>(supabase: SupabaseClient, table: string): Promise<T[]> {
  const result = await supabase.from(table).select("*")
  if (result.error) throw new Error(`${table}: ${result.error.message}`)
  return (result.data ?? []) as T[]
}

function userFrom(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    email: String(row.email ?? ""),
    passwordHash: "",
    companyName: String(row.company_name ?? ""),
    role: row.role === "admin" ? "admin" : "brand",
    createdAt: iso(row.created_at),
    onboardingComplete: Boolean(row.onboarding_complete),
  }
}

function brandFrom(row: Record<string, unknown>): Brand {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    websiteUrl: String(row.website_url ?? ""),
    documentName: String(row.document_name ?? ""),
    documentText: String(row.document_text ?? ""),
    manualDescription: String(row.manual_description ?? ""),
    profile: (row.profile ?? {}) as Brand["profile"],
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  }
}

function campaignFrom(row: Record<string, unknown>, strategy: CampaignStrategy | null): Campaign {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    brandId: String(row.brand_id),
    name: String(row.name ?? ""),
    status: row.status as Campaign["status"],
    mode: row.mode as Campaign["mode"],
    primaryGoal: String(row.primary_goal ?? ""),
    secondaryGoals: (row.secondary_goals as string[]) ?? [],
    successDefinition: String(row.success_definition ?? ""),
    audience: (row.audience ?? {}) as Campaign["audience"],
    currency: row.currency === "USD" ? "USD" : "INR",
    budget: num(row.budget),
    creatorCountMode: row.creator_count_mode === "specified" ? "specified" : "recommend",
    requestedCreatorCount: row.requested_creator_count == null ? null : num(row.requested_creator_count),
    timing: (row.timing ?? {}) as Campaign["timing"],
    strategy,
    sourcingRequestedAt: optionalIso(row.sourcing_requested_at),
    sourcingCompletedAt: optionalIso(row.sourcing_completed_at),
    shortlistApprovedAt: optionalIso(row.shortlist_approved_at),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  }
}

function creatorFrom(row: Record<string, unknown>): Creator {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    handle: String(row.handle ?? ""),
    platform: row.platform as Creator["platform"],
    country: String(row.country ?? ""),
    city: String(row.city ?? ""),
    niche: String(row.niche ?? ""),
    subNiches: (row.sub_niches as string[]) ?? [],
    tier: row.tier as Creator["tier"],
    languages: (row.languages as string[]) ?? [],
    contentFormats: (row.content_formats as string[]) ?? [],
    creatorType: String(row.creator_type ?? ""),
    previousCategories: (row.previous_categories as string[]) ?? [],
    tags: [],
    internalNotes: String(row.internal_notes ?? ""),
    status: row.status === "archived" ? "archived" : "active",
    isDemo: Boolean(row.is_demo),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  }
}

export async function loadRemote(): Promise<Database> {
  const supabase = await createSupabaseServer()
  if (!supabase) return emptyDatabase()
  const [userRows, brandRows, campaignRows, strategyRows, creatorRows, metricRows, tagRows, linkRows, savedRows, planRows, accountRows, transactionRows, requestRows, noteRows] =
    await Promise.all([
      rows<Record<string, unknown>>(supabase, "users"),
      rows<Record<string, unknown>>(supabase, "brands"),
      rows<Record<string, unknown>>(supabase, "campaigns"),
      rows<Record<string, unknown>>(supabase, "campaign_strategies"),
      rows<Record<string, unknown>>(supabase, "creators"),
      rows<Record<string, unknown>>(supabase, "creator_metrics"),
      rows<Record<string, unknown>>(supabase, "creator_tags"),
      rows<Record<string, unknown>>(supabase, "campaign_creators"),
      rows<Record<string, unknown>>(supabase, "creator_shortlists"),
      rows<Record<string, unknown>>(supabase, "plans"),
      rows<Record<string, unknown>>(supabase, "credit_accounts"),
      rows<Record<string, unknown>>(supabase, "credit_transactions"),
      rows<Record<string, unknown>>(supabase, "managed_requests"),
      rows<Record<string, unknown>>(supabase, "admin_notes"),
    ])

  const tagsByCreator = new Map<string, string[]>()
  const creatorTags: CreatorTag[] = tagRows.map((row) => {
    const tag = { creatorId: String(row.creator_id), tag: String(row.tag) }
    const list = tagsByCreator.get(tag.creatorId) ?? []
    list.push(tag.tag)
    tagsByCreator.set(tag.creatorId, list)
    return tag
  })
  const strategies = new Map(strategyRows.map((row) => [String(row.campaign_id), row.payload as CampaignStrategy]))
  const creators = creatorRows.map((row) => ({ ...creatorFrom(row), tags: tagsByCreator.get(String(row.id)) ?? [] }))

  return {
    users: userRows.map(userFrom),
    sessions: [],
    passwordResets: [],
    brands: brandRows.map(brandFrom),
    campaigns: campaignRows.map((row) => campaignFrom(row, strategies.get(String(row.id)) ?? null)),
    creators,
    creatorMetrics: metricRows.map((row) => ({
      creatorId: String(row.creator_id),
      followers: num(row.followers),
      averageViews: num(row.average_views),
      engagementRate: num(row.engagement_rate),
      audienceAge: String(row.audience_age ?? ""),
      audienceAgeMix: (row.audience_age_mix ?? {}) as CreatorMetric["audienceAgeMix"],
      audienceGender: (row.audience_gender ?? { female: 0, male: 0, other: 0 }) as CreatorMetric["audienceGender"],
      audienceGeography: (row.audience_geography ?? []) as CreatorMetric["audienceGeography"],
      averageVideoDurationSec: num(row.average_video_duration_sec),
      estimatedRateMin: optionalNum(row.estimated_rate_min),
      estimatedRateMax: optionalNum(row.estimated_rate_max),
      rateCurrency: row.rate_currency === "USD" || row.rate_currency === "INR" ? row.rate_currency : null,
      lastVerifiedAt: String(row.last_verified_at ?? "").slice(0, 10),
    })),
    creatorTags,
    campaignCreators: linkRows.map((row) => ({
      id: String(row.id),
      campaignId: String(row.campaign_id),
      creatorId: String(row.creator_id),
      relationship: row.relationship as CampaignCreator["relationship"],
      visibility: row.visibility as CampaignCreator["visibility"],
      source: row.source as CampaignCreator["source"],
      workflowStatus: row.workflow_status as CampaignCreator["workflowStatus"],
      fit: row.fit as CampaignCreator["fit"],
      activatedAt: optionalIso(row.activated_at),
      creditsCharged: num(row.credits_charged),
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
    })),
    savedCreators: savedRows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      creatorId: String(row.creator_id),
      createdAt: iso(row.created_at),
    })),
    plans: planRows.map((row) => ({
      id: String(row.id),
      name: String(row.name ?? ""),
      monthlyCredits: num(row.monthly_credits),
      priceMonthly: optionalNum(row.price_monthly),
      currency: row.currency === "USD" || row.currency === "INR" ? row.currency : null,
      billingProvider: row.billing_provider ? String(row.billing_provider) : null,
      active: Boolean(row.active),
      description: String(row.description ?? ""),
    })),
    creditAccounts: accountRows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      planId: String(row.plan_id),
      balance: num(row.balance),
      allowance: num(row.allowance),
      usedThisCycle: num(row.used_this_cycle),
      cycleStart: iso(row.cycle_start),
      cycleEnd: iso(row.cycle_end),
      updatedAt: iso(row.updated_at),
    })),
    creditTransactions: transactionRows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      accountId: String(row.account_id),
      campaignId: row.campaign_id ? String(row.campaign_id) : null,
      creatorId: row.creator_id ? String(row.creator_id) : null,
      amount: num(row.amount),
      balanceAfter: num(row.balance_after),
      reason: row.reason as CreditTransaction["reason"],
      note: String(row.note ?? ""),
      createdAt: iso(row.created_at),
    })),
    managedRequests: requestRows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      campaignId: String(row.campaign_id),
      name: String(row.name ?? ""),
      email: String(row.email ?? ""),
      budget: num(row.budget),
      currency: row.currency === "USD" ? "USD" : "INR",
      creatorCount: num(row.creator_count),
      deadline: row.deadline ? String(row.deadline).slice(0, 10) : "",
      requirements: String(row.requirements ?? ""),
      notes: String(row.notes ?? ""),
      status: row.status as ManagedRequest["status"],
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
    })),
    adminNotes: noteRows.map((row) => ({
      id: String(row.id),
      authorId: String(row.author_id),
      targetType: row.target_type as AdminNote["targetType"],
      targetId: String(row.target_id),
      body: String(row.body ?? ""),
      createdAt: iso(row.created_at),
    })),
  }
}

function diffBy<T>(before: T[], after: T[], idOf: (row: T) => string) {
  const previous = new Map(before.map((row) => [idOf(row), JSON.stringify(row)]))
  const next = new Map(after.map((row) => [idOf(row), row]))
  const upserts = [...next.entries()].filter(([id, row]) => previous.get(id) !== JSON.stringify(row)).map(([, row]) => row)
  const deletes = [...previous.keys()].filter((id) => !next.has(id))
  return { upserts, deletes }
}

async function write(supabase: SupabaseClient, table: string, values: Record<string, unknown>[], conflict: string) {
  if (!values.length) return
  const result = await supabase.from(table).upsert(values, { onConflict: conflict })
  if (result.error) throw new Error(`${table}: ${result.error.message}`)
}

async function remove(supabase: SupabaseClient, table: string, column: string, ids: string[]) {
  if (!ids.length) return
  const result = await supabase.from(table).delete().in(column, ids)
  if (result.error) throw new Error(`${table}: ${result.error.message}`)
}

export async function saveRemote(before: Database, after: Database) {
  const supabase = await createSupabaseServer()
  if (!supabase) throw new Error("Supabase is not configured.")

  const users = diffBy(before.users, after.users, (row) => row.id)
  await write(supabase, "users", users.upserts.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    company_name: row.companyName,
    role: row.role,
    created_at: row.createdAt,
    onboarding_complete: row.onboardingComplete,
  })), "id")

  const brands = diffBy(before.brands, after.brands, (row) => row.id)
  await write(supabase, "brands", brands.upserts.map((row) => ({
    id: row.id,
    user_id: row.userId,
    website_url: row.websiteUrl,
    document_name: row.documentName,
    document_text: row.documentText,
    manual_description: row.manualDescription,
    profile: row.profile,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  })), "id")

  const campaigns = diffBy(
    before.campaigns.map((row) => ({ ...row, strategy: null })),
    after.campaigns.map((row) => ({ ...row, strategy: null })),
    (row) => row.id,
  )
  await write(supabase, "campaigns", campaigns.upserts.map((row) => ({
    id: row.id,
    user_id: row.userId,
    brand_id: row.brandId,
    name: row.name,
    status: row.status,
    mode: row.mode,
    primary_goal: row.primaryGoal,
    secondary_goals: row.secondaryGoals,
    success_definition: row.successDefinition,
    audience: row.audience,
    currency: row.currency,
    budget: row.budget,
    creator_count_mode: row.creatorCountMode,
    requested_creator_count: row.requestedCreatorCount,
    timing: row.timing,
    sourcing_requested_at: row.sourcingRequestedAt,
    sourcing_completed_at: row.sourcingCompletedAt,
    shortlist_approved_at: row.shortlistApprovedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  })), "id")

  const strategiesBefore = before.campaigns.filter((row) => row.strategy).map((row) => ({ id: row.id, strategy: row.strategy }))
  const strategiesAfter = after.campaigns.filter((row) => row.strategy).map((row) => ({ id: row.id, strategy: row.strategy }))
  const strategies = diffBy(strategiesBefore, strategiesAfter, (row) => row.id)
  await write(supabase, "campaign_strategies", strategies.upserts.map((row) => ({
    id: row.id,
    campaign_id: row.id,
    provider: row.strategy?.provider ?? "mock",
    payload: row.strategy,
    created_at: row.strategy?.generatedAt ?? new Date().toISOString(),
  })), "id")

  const creators = diffBy(
    before.creators.map((row) => ({ ...row, tags: [...row.tags].sort() })),
    after.creators.map((row) => ({ ...row, tags: [...row.tags].sort() })),
    (row) => row.id,
  )
  await write(supabase, "creators", creators.upserts.map((row) => ({
    id: row.id,
    name: row.name,
    handle: row.handle,
    platform: row.platform,
    country: row.country,
    city: row.city,
    niche: row.niche,
    sub_niches: row.subNiches,
    tier: row.tier,
    languages: row.languages,
    content_formats: row.contentFormats,
    creator_type: row.creatorType,
    previous_categories: row.previousCategories,
    internal_notes: row.internalNotes,
    status: row.status,
    is_demo: row.isDemo,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  })), "id")

  const metrics = diffBy(before.creatorMetrics, after.creatorMetrics, (row) => row.creatorId)
  await write(supabase, "creator_metrics", metrics.upserts.map((row) => ({
    creator_id: row.creatorId,
    followers: row.followers,
    average_views: row.averageViews,
    engagement_rate: row.engagementRate,
    audience_age: row.audienceAge,
    audience_age_mix: row.audienceAgeMix,
    audience_gender: row.audienceGender,
    audience_geography: row.audienceGeography,
    average_video_duration_sec: row.averageVideoDurationSec,
    estimated_rate_min: row.estimatedRateMin,
    estimated_rate_max: row.estimatedRateMax,
    rate_currency: row.rateCurrency,
    last_verified_at: row.lastVerifiedAt || null,
  })), "creator_id")

  const tags = diffBy(before.creatorTags, after.creatorTags, (row) => `${row.creatorId}:${row.tag}`)
  if (tags.deletes.length || tags.upserts.length) {
    const changedCreators = new Set([
      ...tags.deletes.map((key) => key.split(":")[0]),
      ...tags.upserts.map((row) => row.creatorId),
    ])
    await remove(supabase, "creator_tags", "creator_id", [...changedCreators])
    await write(
      supabase,
      "creator_tags",
      after.creatorTags.filter((row) => changedCreators.has(row.creatorId)).map((row) => ({ creator_id: row.creatorId, tag: row.tag })),
      "creator_id,tag",
    )
  }

  const links = diffBy(before.campaignCreators, after.campaignCreators, (row) => row.id)
  await write(supabase, "campaign_creators", links.upserts.map((row) => ({
    id: row.id,
    campaign_id: row.campaignId,
    creator_id: row.creatorId,
    relationship: row.relationship,
    visibility: row.visibility,
    source: row.source,
    workflow_status: row.workflowStatus,
    fit: row.fit,
    activated_at: row.activatedAt,
    credits_charged: row.creditsCharged,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  })), "id")

  const saved = diffBy(before.savedCreators, after.savedCreators, (row) => row.id)
  await write(supabase, "creator_shortlists", saved.upserts.map((row) => ({
    id: row.id,
    user_id: row.userId,
    creator_id: row.creatorId,
    created_at: row.createdAt,
  })), "id")

  const accounts = diffBy(before.creditAccounts, after.creditAccounts, (row) => row.id)
  await write(supabase, "credit_accounts", accounts.upserts.map((row) => ({
    id: row.id,
    user_id: row.userId,
    plan_id: row.planId,
    balance: row.balance,
    allowance: row.allowance,
    used_this_cycle: row.usedThisCycle,
    cycle_start: row.cycleStart,
    cycle_end: row.cycleEnd,
    updated_at: row.updatedAt,
  })), "id")

  const transactions = diffBy(before.creditTransactions, after.creditTransactions, (row) => row.id)
  await write(supabase, "credit_transactions", transactions.upserts.map((row) => ({
    id: row.id,
    user_id: row.userId,
    account_id: row.accountId,
    campaign_id: row.campaignId,
    creator_id: row.creatorId,
    amount: row.amount,
    balance_after: row.balanceAfter,
    reason: row.reason,
    note: row.note,
    created_at: row.createdAt,
  })), "id")

  const requests = diffBy(before.managedRequests, after.managedRequests, (row) => row.id)
  await write(supabase, "managed_requests", requests.upserts.map((row) => ({
    id: row.id,
    user_id: row.userId,
    campaign_id: row.campaignId,
    name: row.name,
    email: row.email,
    budget: row.budget,
    currency: row.currency,
    creator_count: row.creatorCount,
    deadline: row.deadline || null,
    requirements: row.requirements,
    notes: row.notes,
    status: row.status,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  })), "id")

  const notes = diffBy(before.adminNotes, after.adminNotes, (row) => row.id)
  await write(supabase, "admin_notes", notes.upserts.map((row) => ({
    id: row.id,
    author_id: row.authorId,
    target_type: row.targetType,
    target_id: row.targetId,
    body: row.body,
    created_at: row.createdAt,
  })), "id")

  await remove(supabase, "campaign_strategies", "id", strategies.deletes)
  await remove(supabase, "campaign_creators", "id", links.deletes)
  await remove(supabase, "creator_shortlists", "id", saved.deletes)
  await remove(supabase, "managed_requests", "id", requests.deletes)
  await remove(supabase, "admin_notes", "id", notes.deletes)
  await remove(supabase, "credit_transactions", "id", transactions.deletes)
  await remove(supabase, "campaigns", "id", campaigns.deletes)
  await remove(supabase, "brands", "id", brands.deletes)
  await remove(supabase, "creator_metrics", "creator_id", metrics.deletes)
  await remove(supabase, "creators", "id", creators.deletes)
  await remove(supabase, "credit_accounts", "id", accounts.deletes)
}
