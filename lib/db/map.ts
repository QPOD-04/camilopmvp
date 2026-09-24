import type {
  Brand,
  Campaign,
  CampaignCreator,
  CampaignStrategy,
  Creator,
  CreatorMetric,
  CreditAccount,
  CreditTransaction,
  ManagedRequest,
  User,
} from "@/lib/domain/types"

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

export function mapUser(row: Record<string, unknown>): User {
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

export function mapBrand(row: Record<string, unknown>): Brand {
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

export function mapCampaign(row: Record<string, unknown>, strategy: CampaignStrategy | null): Campaign {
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

export function mapCreator(row: Record<string, unknown>, tags: string[]): Creator {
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
    tags,
    internalNotes: String(row.internal_notes ?? ""),
    status: row.status === "archived" ? "archived" : "active",
    isDemo: Boolean(row.is_demo),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  }
}

export function mapMetric(row: Record<string, unknown>): CreatorMetric {
  return {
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
  }
}

export function mapLink(row: Record<string, unknown>): CampaignCreator {
  return {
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
  }
}

export function mapAccount(row: Record<string, unknown>): CreditAccount {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    planId: String(row.plan_id),
    balance: num(row.balance),
    allowance: num(row.allowance),
    usedThisCycle: num(row.used_this_cycle),
    cycleStart: iso(row.cycle_start),
    cycleEnd: iso(row.cycle_end),
    updatedAt: iso(row.updated_at),
  }
}

export function mapTransaction(row: Record<string, unknown>): CreditTransaction {
  return {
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
  }
}

export function mapRequest(row: Record<string, unknown>): ManagedRequest {
  return {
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
  }
}
