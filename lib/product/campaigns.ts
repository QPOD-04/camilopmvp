import "server-only"

import { CREDITS_PER_CREATOR } from "@/lib/domain/constants"
import { createStrategy } from "@/lib/strategy"
import { generateStrategy } from "@/lib/strategy/generate"
import type { BrandProfile, CampaignStrategy, StrategyInput } from "@/lib/domain/types"
import { campaignEvent, mapCampaign, notify, once, productDb, ProductError, recordAiRun, remember, track } from "@/lib/product/core"
import { assertTransition, type Lifecycle } from "@/lib/product/states"
import { explainMatch, matchCreators } from "@/lib/product/matching"
import { ensureAffiliateLink } from "@/lib/product/affiliate"

export type CampaignDraft = {
  productType: "influencer" | "affiliate" | "clipping"
  name: string
  objective: string
  productService: string
  description: string
  targetAudience: string
  geography: string
  platforms: string[]
  categories: string[]
  niches: string[]
  contentTypes: string[]
  durationWeeks: number
  budget: number
  currency: "INR" | "USD"
  creatorCount: number | null
  deliverables: string
  followerMin: number | null
  followerMax: number | null
  engagementMin: number | null
  engagementMax: number | null
  launchDate: string
  additionalRequirements: string
  applicationDeadline: string
  compensationModel: string
  compensationAmount: number | null
}

function audienceFrom(draft: CampaignDraft) {
  return {
    country: draft.geography,
    city: "",
    ageRanges: [],
    gender: "",
    language: "",
    interests: draft.categories,
    audienceType: [],
    businessModel: "",
    notes: draft.targetAudience,
  }
}

export async function listBrandCampaigns(userId: string) {
  const supabase = await productDb()
  const result = await supabase.from("campaigns").select("*").eq("user_id", userId).order("updated_at", { ascending: false })
  if (result.error) throw new ProductError("Could not load campaigns.")
  return (result.data ?? []).map((row) => mapCampaign(row as Record<string, unknown>))
}

export async function getCampaign(userId: string, campaignId: string, role: "brand" | "creator" | "admin") {
  const supabase = await productDb()
  const result = await supabase.from("campaigns").select("*").eq("id", campaignId).maybeSingle()
  if (result.error || !result.data) throw new ProductError("Campaign not found.")
  const campaign = mapCampaign(result.data as Record<string, unknown>)
  if (role === "brand" && campaign.userId !== userId) throw new ProductError("Campaign not found.")
  const strategies = await supabase
    .from("campaign_strategies")
    .select("*")
    .eq("campaign_id", campaignId)
    .order("version", { ascending: false })
  return { campaign, strategies: strategies.data ?? [] }
}

export async function createProductCampaign(userId: string, draft: CampaignDraft) {
  const supabase = await productDb()
  const brand = await supabase.from("brands").select("id, company_name, profile").eq("user_id", userId).maybeSingle()
  if (!brand.data) throw new ProductError("Finish brand onboarding before creating a campaign.")
  const now = new Date().toISOString()
  const id = crypto.randomUUID()
  const inserted = await supabase.from("campaigns").insert({
    id,
    user_id: userId,
    brand_id: brand.data.id,
    name: draft.name.trim() || "Untitled campaign",
    status: "draft",
    mode: "unset",
    product_type: draft.productType,
    lifecycle: "draft",
    primary_goal: draft.objective,
    description: draft.description,
    product_service: draft.productService,
    platforms: draft.platforms,
    categories: draft.categories,
    niches: draft.niches,
    content_types: draft.contentTypes,
    deliverables: draft.deliverables,
    follower_min: draft.followerMin,
    follower_max: draft.followerMax,
    engagement_min: draft.engagementMin,
    engagement_max: draft.engagementMax,
    launch_date: draft.launchDate || null,
    additional_requirements: draft.additionalRequirements,
    application_deadline: draft.applicationDeadline || null,
    compensation_model: draft.compensationModel,
    compensation_amount: draft.compensationAmount,
    creator_count_mode: draft.creatorCount ? "specified" : "recommend",
    requested_creator_count: draft.creatorCount,
    currency: draft.currency,
    budget: draft.budget || 0,
    audience: audienceFrom(draft),
    timing: { durationWeeks: draft.durationWeeks || 4, startDate: "", launchDate: draft.launchDate, importantDates: "", desiredFirstPost: "" },
    created_at: now,
    updated_at: now,
  })
  if (inserted.error) throw new ProductError("Could not create the campaign.")
  if (draft.productType === "affiliate") {
    await supabase.from("affiliate_campaigns").insert({
      campaign_id: id,
      model: draft.compensationModel === "cpi" || draft.compensationModel === "cps" ? draft.compensationModel : "cpa",
      commission_value: draft.compensationAmount ?? 0,
      currency: draft.currency,
      product_kind: "saas",
      destination_url: "",
    })
  }
  await campaignEvent(supabase, { campaignId: id, actorId: userId, actorRole: "brand", action: "campaign_created", newState: "draft" })
  await track(supabase, { userId, role: "brand", name: "campaign_created", entityType: "campaign", entityId: id })
  await notify(supabase, {
    userId,
    title: "Campaign created",
    body: `${draft.name || "Untitled campaign"} is saved as a draft.`,
    href: `/brand/campaigns/${id}`,
    dedupeKey: `campaign-created-${id}`,
  })
  return id
}

export async function saveCampaignDraft(userId: string, campaignId: string, draft: Partial<CampaignDraft>) {
  const { campaign } = await getCampaign(userId, campaignId, "brand")
  if (campaign.lifecycle !== "draft" && campaign.lifecycle !== "strategy_generated") {
    throw new ProductError("This campaign can no longer be edited as a draft.")
  }
  const supabase = await productDb()
  const updated = await supabase
    .from("campaigns")
    .update({
      name: draft.name ?? campaign.name,
      primary_goal: draft.objective ?? campaign.primaryGoal,
      description: draft.description ?? campaign.description,
      product_service: draft.productService ?? campaign.productService,
      platforms: draft.platforms ?? campaign.platforms,
      categories: draft.categories ?? campaign.categories,
      niches: draft.niches ?? campaign.niches,
      content_types: draft.contentTypes ?? campaign.contentTypes,
      deliverables: draft.deliverables ?? campaign.deliverables,
      budget: draft.budget ?? campaign.budget,
      currency: draft.currency ?? campaign.currency,
      requested_creator_count: draft.creatorCount ?? campaign.requestedCreatorCount,
      follower_min: draft.followerMin ?? campaign.followerMin,
      follower_max: draft.followerMax ?? campaign.followerMax,
      additional_requirements: draft.additionalRequirements ?? campaign.additionalRequirements,
      updated_at: new Date().toISOString(),
    })
    .eq("id", campaignId)
    .eq("user_id", userId)
  if (updated.error) throw new ProductError("Could not save the draft.")
}

async function transition(userId: string, campaignId: string, to: Lifecycle, reason?: string) {
  const { campaign } = await getCampaign(userId, campaignId, "brand")
  assertTransition(campaign.lifecycle, to)
  const supabase = await productDb()
  const mappedStatus =
    to === "draft"
      ? "draft"
      : to === "strategy_generated"
        ? "strategy_ready"
        : to === "creator_selection"
          ? "recommendations_ready"
          : to === "completed" || to === "published" || to === "finalized"
            ? "active"
            : campaign.status
  const updated = await supabase
    .from("campaigns")
    .update({ lifecycle: to, status: mappedStatus, updated_at: new Date().toISOString() })
    .eq("id", campaignId)
    .eq("user_id", userId)
  if (updated.error) throw new ProductError("Could not update campaign state.")
  await campaignEvent(supabase, {
    campaignId,
    actorId: userId,
    actorRole: "brand",
    action: "lifecycle_changed",
    oldState: campaign.lifecycle,
    newState: to,
    reason,
  })
  return to
}

export async function generateCampaignStrategy(userId: string, campaignId: string) {
  const { campaign, strategies } = await getCampaign(userId, campaignId, "brand")
  const supabase = await productDb()
  const brand = await supabase.from("brands").select("*").eq("id", campaign.brandId).maybeSingle()
  const profile = ((brand.data as { profile?: BrandProfile } | null)?.profile ?? {
    brandName: (brand.data as { company_name?: string } | null)?.company_name ?? "",
    product: campaign.productService,
    category: campaign.categories[0] ?? "",
    valueProposition: campaign.description,
    positioning: "",
    targetCustomer: String(campaign.audience.notes ?? ""),
    geographicAvailability: String(campaign.audience.country ?? ""),
    priceAov: "",
    tone: "",
    differentiators: "",
    benefits: "",
    competitors: "",
    confidence: {},
  }) as BrandProfile
  const started = Date.now()
  const input: StrategyInput = {
    brand: profile,
    primaryGoal: campaign.primaryGoal || "brand_awareness",
    secondaryGoals: [],
    successDefinition: campaign.description,
    audience: {
      country: String(campaign.audience.country ?? ""),
      city: "",
      ageRanges: [],
      gender: "",
      language: "",
      interests: campaign.categories,
      audienceType: [],
      businessModel: "" as const,
      notes: String(campaign.audience.notes ?? ""),
    },
    currency: campaign.currency === "USD" ? "USD" : "INR",
    budget: campaign.budget || 1,
    creatorCountMode: campaign.creatorCountMode === "specified" ? "specified" : "recommend",
    requestedCreatorCount: campaign.requestedCreatorCount,
    timing: {
      startDate: "",
      launchDate: campaign.launchDate,
      durationWeeks: Number((campaign.timing as { durationWeeks?: number }).durationWeeks ?? 4),
      importantDates: "",
      desiredFirstPost: "",
    },
    catalogRates: [],
  }
  let strategy: CampaignStrategy
  try {
    strategy = await createStrategy(input)
  } catch (error) {
    await recordAiRun(supabase, {
      kind: "strategy",
      provider: process.env.AI_PROVIDER ?? "mock",
      campaignId,
      actorId: userId,
      success: false,
      latencyMs: Date.now() - started,
      error: error instanceof Error ? error.message : "Strategy failed",
    })
    throw new ProductError("Strategy generation failed. The draft is unchanged.")
  }
  const version = (strategies[0] as { version?: number } | undefined)?.version ? Number((strategies[0] as { version: number }).version) + 1 : 1
  const requirements = {
    platforms: strategy.recommendedCreatorMix.platformMix.map((row) => row.platform.toLowerCase()),
    categories: strategy.recommendedCreatorMix.nicheMix.map((row) => row.niche),
    niches: campaign.niches,
    geography: [String(campaign.audience.country ?? "")].filter(Boolean),
    followerMin: campaign.followerMin,
    followerMax: campaign.followerMax,
    engagementMin: campaign.engagementMin,
    contentTypes: campaign.contentTypes,
    creatorCount: strategy.campaignSummary.recommendedCreatorCount,
  }
  const saved = await supabase.from("campaign_strategies").insert({
    id: crypto.randomUUID(),
    campaign_id: campaignId,
    version,
    provider: strategy.provider,
    payload: strategy,
    status: "generated",
    generated_by: userId,
    requirements,
    latency_ms: Date.now() - started,
    model: process.env.OPENAI_MODEL ?? process.env.ANTHROPIC_MODEL ?? process.env.GEMINI_MODEL ?? null,
  })
  if (saved.error) throw new ProductError("Could not store the strategy.")
  await recordAiRun(supabase, {
    kind: "strategy",
    provider: strategy.provider,
    model: process.env.OPENAI_MODEL ?? null,
    campaignId,
    actorId: userId,
    success: true,
    latencyMs: Date.now() - started,
  })
  if (campaign.lifecycle === "draft") await transition(userId, campaignId, "strategy_generated")
  await notify(supabase, {
    userId,
    title: "Strategy ready",
    body: "A campaign strategy is ready to review.",
    href: `/brand/campaigns/${campaignId}`,
    dedupeKey: `strategy-${campaignId}-${version}`,
  })
  await track(supabase, { userId, role: "brand", name: "strategy_generated", entityType: "campaign", entityId: campaignId })
  return strategy
}

export async function editStrategy(userId: string, campaignId: string, payload: Record<string, unknown>) {
  const { campaign, strategies } = await getCampaign(userId, campaignId, "brand")
  if (campaign.lifecycle !== "strategy_generated" && campaign.lifecycle !== "strategy_approved" && campaign.lifecycle !== "creator_selection") {
    throw new ProductError("This strategy can no longer be edited.")
  }
  const latest = strategies[0] as Record<string, unknown> | undefined
  const supabase = await productDb()
  const version = latest?.version ? Number(latest.version) + 1 : 1
  const inserted = await supabase.from("campaign_strategies").insert({
    id: crypto.randomUUID(),
    campaign_id: campaignId,
    version,
    provider: String(latest?.provider ?? "mock"),
    payload: { ...(latest?.payload as object ?? {}), ...payload },
    status: "edited",
    generated_by: userId,
    edited_at: new Date().toISOString(),
    requirements: latest?.requirements ?? {},
  })
  if (inserted.error) throw new ProductError("Could not save the edited strategy.")
}

export async function approveStrategy(userId: string, campaignId: string) {
  const { campaign, strategies } = await getCampaign(userId, campaignId, "brand")
  const latest = strategies[0] as Record<string, unknown> | undefined
  if (!latest) throw new ProductError("Generate a strategy first.")
  const supabase = await productDb()
  await supabase
    .from("campaign_strategies")
    .update({ status: "approved", approved_at: new Date().toISOString(), approved_by: userId })
    .eq("id", latest.id)
  await supabase.from("campaigns").update({ creator_visible: true, updated_at: new Date().toISOString() }).eq("id", campaignId)
  if (campaign.lifecycle === "strategy_generated") await transition(userId, campaignId, "strategy_approved")
  const afterApprove = await getCampaign(userId, campaignId, "brand")
  if (afterApprove.campaign.lifecycle === "strategy_approved") {
    await transition(userId, campaignId, "creator_selection")
  }
  await matchAndAttach(userId, campaignId)
  await track(supabase, { userId, role: "brand", name: "strategy_approved", entityType: "campaign", entityId: campaignId })
}

export async function matchAndAttach(userId: string, campaignId: string) {
  const { campaign, strategies } = await getCampaign(userId, campaignId, "brand")
  const latest = strategies[0] as { payload?: CampaignStrategy; requirements?: Record<string, unknown> } | undefined
  const supabase = await productDb()
  const started = Date.now()
  const matches = await matchCreators(campaign, latest?.payload ?? generateStrategy({
    brand: {
      brandName: "",
      product: campaign.productService,
      category: campaign.categories[0] ?? "",
      valueProposition: "",
      positioning: "",
      targetCustomer: "",
      geographicAvailability: "",
      priceAov: "",
      tone: "",
      differentiators: "",
      benefits: "",
      competitors: "",
      confidence: {},
    },
    primaryGoal: campaign.primaryGoal || "brand_awareness",
    secondaryGoals: [],
    successDefinition: "",
    audience: {
      country: String(campaign.audience.country ?? ""),
      city: "",
      ageRanges: [],
      gender: "",
      language: "",
      interests: campaign.categories,
      audienceType: [],
      businessModel: "",
      notes: "",
    },
    currency: campaign.currency === "USD" ? "USD" : "INR",
    budget: campaign.budget || 1,
    creatorCountMode: "recommend",
    requestedCreatorCount: null,
    timing: { startDate: "", launchDate: "", durationWeeks: 4, importantDates: "", desiredFirstPost: "" },
    catalogRates: [],
  }))
  await recordAiRun(supabase, {
    kind: "matching",
    provider: "rules",
    campaignId,
    actorId: userId,
    success: true,
    latencyMs: Date.now() - started,
  })
  const now = new Date().toISOString()
  for (const match of matches.slice(0, 12)) {
    await supabase.from("campaign_creators").upsert(
      {
        id: crypto.randomUUID(),
        campaign_id: campaignId,
        creator_id: match.id,
        relationship: "recommended",
        visibility: "published",
        source: "match",
        workflow_status: "shortlisted",
        fit: match.fit,
        match_reasons: match.reasons,
        added_by: userId,
        created_at: now,
        updated_at: now,
      },
      { onConflict: "campaign_id,creator_id" }
    )
    await supabase.from("campaign_creators").update({ fit: match.fit, match_reasons: match.reasons, updated_at: now }).eq("campaign_id", campaignId).eq("creator_id", match.id)
  }
  return matches
}

export async function shortlistCreator(userId: string, campaignId: string, creatorId: string) {
  const { campaign } = await getCampaign(userId, campaignId, "brand")
  const supabase = await productDb()
  const existing = await supabase.from("campaign_creators").select("*").eq("campaign_id", campaignId).eq("creator_id", creatorId).maybeSingle()
  const now = new Date().toISOString()
  if (existing.data) {
    await supabase
      .from("campaign_creators")
      .update({ relationship: "shortlisted", visibility: "published", updated_at: now })
      .eq("id", (existing.data as { id: string }).id)
  } else {
    await supabase.from("campaign_creators").insert({
      id: crypto.randomUUID(),
      campaign_id: campaignId,
      creator_id: creatorId,
      relationship: "shortlisted",
      visibility: "published",
      source: "brand",
      workflow_status: "shortlisted",
      fit: {},
      match_reasons: [],
      added_by: userId,
      created_at: now,
      updated_at: now,
    })
  }
  await track(supabase, { userId, role: "brand", name: "creator_shortlisted", entityType: "campaign", entityId: campaignId, metadata: { creatorId } })
  return campaign
}

export async function inviteCreator(userId: string, campaignId: string, creatorId: string, message: string) {
  await getCampaign(userId, campaignId, "brand")
  await shortlistCreator(userId, campaignId, creatorId)
  const supabase = await productDb()
  const inserted = await supabase.from("campaign_invitations").upsert(
    {
      campaign_id: campaignId,
      creator_id: creatorId,
      invited_by: userId,
      status: "invited",
      message,
    },
    { onConflict: "campaign_id,creator_id" }
  )
  if (inserted.error) throw new ProductError("Could not send the invitation.")
  const creator = await supabase.from("creators").select("account_user_id, name").eq("id", creatorId).maybeSingle()
  const accountId = (creator.data as { account_user_id?: string } | null)?.account_user_id
  if (accountId) {
    await notify(supabase, {
      userId: accountId,
      title: "Campaign invitation",
      body: "A brand invited you to a campaign.",
      href: `/creator/campaigns/${campaignId}`,
      dedupeKey: `invite-${campaignId}-${creatorId}`,
    })
  }
  await track(supabase, { userId, role: "brand", name: "creator_invited", entityType: "campaign", entityId: campaignId })
}

export async function activateCreator(userId: string, campaignId: string, creatorId: string, idempotencyKey: string) {
  const { campaign } = await getCampaign(userId, campaignId, "brand")
  const supabase = await productDb()
  const gate = await once(supabase, idempotencyKey, userId, "activate", `${campaignId}:${creatorId}`)
  if (gate.replay) return gate.result
  const existing = await supabase.from("campaign_creators").select("*").eq("campaign_id", campaignId).eq("creator_id", creatorId).maybeSingle()
  if ((existing.data as { relationship?: string } | null)?.relationship === "activated") {
    await remember(supabase, idempotencyKey, { activated: false, reason: "already" })
    return { activated: false, reason: "already" }
  }
  const account = await supabase.from("credit_accounts").select("*").eq("user_id", userId).maybeSingle()
  if (!account.data || Number((account.data as { balance: number }).balance) < CREDITS_PER_CREATOR) {
    throw new ProductError("Not enough credits to activate this creator.")
  }
  const nextBalance = Number((account.data as { balance: number }).balance) - CREDITS_PER_CREATOR
  const debit = await supabase.from("credit_transactions").insert({
    id: crypto.randomUUID(),
    user_id: userId,
    account_id: (account.data as { id: string }).id,
    campaign_id: campaignId,
    creator_id: creatorId,
    amount: -CREDITS_PER_CREATOR,
    balance_after: nextBalance,
    reason: "creator_activation",
    note: `Activated creator on ${campaign.name}.`,
    idempotency_key: idempotencyKey,
  })
  if (debit.error) {
    if (/unique|duplicate/i.test(debit.error.message)) {
      await remember(supabase, idempotencyKey, { activated: false, reason: "duplicate" })
      return { activated: false, reason: "duplicate" }
    }
    throw new ProductError("Could not record the credit transaction.")
  }
  await supabase
    .from("credit_accounts")
    .update({
      balance: nextBalance,
      used_this_cycle: Number((account.data as { used_this_cycle: number }).used_this_cycle) + CREDITS_PER_CREATOR,
      updated_at: new Date().toISOString(),
    })
    .eq("id", (account.data as { id: string }).id)
  const now = new Date().toISOString()
  if (existing.data) {
    await supabase
      .from("campaign_creators")
      .update({
        relationship: "activated",
        workflow_status: "confirmed",
        activated_at: now,
        credits_charged: CREDITS_PER_CREATOR,
        selected: true,
        updated_at: now,
      })
      .eq("id", (existing.data as { id: string }).id)
  } else {
    await supabase.from("campaign_creators").insert({
      id: crypto.randomUUID(),
      campaign_id: campaignId,
      creator_id: creatorId,
      relationship: "activated",
      visibility: "published",
      source: "brand",
      workflow_status: "confirmed",
      fit: {},
      activated_at: now,
      credits_charged: CREDITS_PER_CREATOR,
      selected: true,
      added_by: userId,
    })
  }
  await supabase.from("negotiations").upsert({ campaign_id: campaignId, creator_id: creatorId, status: "open" }, { onConflict: "campaign_id,creator_id" })
  const creator = await supabase.from("creators").select("account_user_id").eq("id", creatorId).maybeSingle()
  const accountUser = (creator.data as { account_user_id?: string } | null)?.account_user_id
  if (accountUser) {
    await notify(supabase, {
      userId: accountUser,
      title: "You were activated",
      body: `${campaign.name} is ready to negotiate and receive a brief.`,
      href: `/creator/campaigns/${campaignId}`,
      dedupeKey: `activated-${campaignId}-${creatorId}`,
    })
  }
  if (campaign.lifecycle === "creator_selection") await transition(userId, campaignId, "negotiation")
  await ensureAffiliateLink(userId, campaignId, creatorId)
  await track(supabase, { userId, role: "brand", name: "creator_accepted", entityType: "campaign", entityId: campaignId })
  const result = { activated: true, cost: CREDITS_PER_CREATOR, balance: nextBalance }
  await remember(supabase, idempotencyKey, result)
  return result
}

export { transition }

export function plannerName() {
  const provider = (process.env.AI_PROVIDER ?? "mock").toLowerCase()
  const live =
    (provider === "openai" && process.env.OPENAI_API_KEY) ||
    (provider === "anthropic" && process.env.ANTHROPIC_API_KEY) ||
    (provider === "gemini" && process.env.GEMINI_API_KEY)
  return live ? provider : "deterministic planner"
}

export { explainMatch }
