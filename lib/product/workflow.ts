import "server-only"

import { campaignEvent, notify, once, productDb, ProductError, remember, track } from "@/lib/product/core"
import { getCampaign, transition } from "@/lib/product/campaigns"
import { brandWaitingHours, creatorControlledHours } from "@/lib/product/reasons"
import { ensureAffiliateLink } from "@/lib/product/affiliate"

export async function creatorIdForUser(userId: string) {
  const supabase = await productDb()
  const row = await supabase.from("creators").select("id").eq("account_user_id", userId).maybeSingle()
  if (!row.data) throw new ProductError("Finish creator onboarding and connect a profile first.")
  return String((row.data as { id: string }).id)
}

export async function listOpenCampaigns(userId: string) {
  const supabase = await productDb()
  const creatorId = await creatorIdForUser(userId).catch(() => null)
  const result = await supabase
    .from("campaigns")
    .select("id, name, product_type, lifecycle, primary_goal, deliverables, platforms, application_deadline, compensation_model, compensation_amount, currency, creator_visible, user_id, brand_id")
    .eq("creator_visible", true)
    .in("lifecycle", ["creator_selection", "negotiation", "finalized"])
    .order("updated_at", { ascending: false })
    .limit(50)
  if (result.error) throw new ProductError("Could not load opportunities.")
  const brandIds = [...new Set((result.data ?? []).map((row) => String((row as { brand_id: string }).brand_id)))]
  const brands = brandIds.length
    ? await supabase.from("brands").select("id, company_name").in("id", brandIds)
    : { data: [] }
  const names = new Map((brands.data ?? []).map((row) => [String((row as { id: string }).id), String((row as { company_name?: string }).company_name ?? "Brand")]))
  let applications: Record<string, unknown>[] = []
  let invitations: Record<string, unknown>[] = []
  if (creatorId) {
    const [apps, invites] = await Promise.all([
      supabase.from("campaign_applications").select("*").eq("creator_id", creatorId),
      supabase.from("campaign_invitations").select("*").eq("creator_id", creatorId),
    ])
    applications = (apps.data ?? []) as Record<string, unknown>[]
    invitations = (invites.data ?? []) as Record<string, unknown>[]
  }
  return (result.data ?? []).map((row) => {
    const item = row as Record<string, unknown>
    const campaignId = String(item.id)
    return {
      id: campaignId,
      name: String(item.name ?? ""),
      productType: String(item.product_type ?? "influencer"),
      lifecycle: String(item.lifecycle ?? ""),
      objective: String(item.primary_goal ?? ""),
      deliverables: String(item.deliverables ?? ""),
      platforms: (item.platforms as string[]) ?? [],
      deadline: item.application_deadline ? String(item.application_deadline) : "",
      compensationModel: String(item.compensation_model ?? ""),
      compensationAmount: item.compensation_amount == null ? null : Number(item.compensation_amount),
      currency: String(item.currency ?? "INR"),
      brandName: names.get(String(item.brand_id)) ?? "Brand",
      application: applications.find((app) => String(app.campaign_id) === campaignId) ?? null,
      invitation: invitations.find((invite) => String(invite.campaign_id) === campaignId) ?? null,
    }
  })
}

export async function applyToCampaign(
  userId: string,
  campaignId: string,
  input: { message: string; proposedRate: number | null; proposedDeliverables: string }
) {
  const creatorId = await creatorIdForUser(userId)
  const { campaign } = await getCampaign(userId, campaignId, "creator")
  if (!campaign.creatorVisible) throw new ProductError("This campaign is not open for applications.")
  const supabase = await productDb()
  const key = `apply-${campaignId}-${creatorId}`
  const gate = await once(supabase, key, userId, "apply", campaignId)
  if (gate.replay) return gate.result
  const inserted = await supabase.from("campaign_applications").insert({
    campaign_id: campaignId,
    creator_id: creatorId,
    user_id: userId,
    message: input.message.trim(),
    proposed_rate: input.proposedRate,
    proposed_deliverables: input.proposedDeliverables.trim(),
    status: "applied",
  })
  if (inserted.error) {
    if (/unique|duplicate/i.test(inserted.error.message)) {
      await remember(supabase, key, { applied: false, reason: "duplicate" })
      return { applied: false, reason: "duplicate" }
    }
    throw new ProductError("Could not submit the application.")
  }
  await supabase.from("campaign_creators").upsert(
    {
      id: crypto.randomUUID(),
      campaign_id: campaignId,
      creator_id: creatorId,
      relationship: "shortlisted",
      visibility: "published",
      source: "application",
      workflow_status: "shortlisted",
      added_by: userId,
    },
    { onConflict: "campaign_id,creator_id" }
  )
  await notify(supabase, {
    userId: campaign.userId,
    title: "Creator application",
    body: `A creator applied to ${campaign.name}.`,
    href: `/brand/campaigns/${campaignId}`,
    dedupeKey: `application-${campaignId}-${creatorId}`,
  })
  await track(supabase, { userId, role: "creator", name: "creator_applied", entityType: "campaign", entityId: campaignId })
  const result = { applied: true }
  await remember(supabase, key, result)
  return result
}

export async function withdrawApplication(userId: string, campaignId: string) {
  const creatorId = await creatorIdForUser(userId)
  const supabase = await productDb()
  const existing = await supabase
    .from("campaign_applications")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("creator_id", creatorId)
    .maybeSingle()
  if (!existing.data) throw new ProductError("No application to withdraw.")
  if ((existing.data as { status: string }).status !== "applied") {
    throw new ProductError("This application can no longer be withdrawn.")
  }
  await supabase
    .from("campaign_applications")
    .update({ status: "withdrawn", updated_at: new Date().toISOString() })
    .eq("id", (existing.data as { id: string }).id)
  await track(supabase, { userId, role: "creator", name: "creator_rejected", entityType: "campaign", entityId: campaignId, metadata: { withdrawn: true } })
}

export async function decideApplication(userId: string, campaignId: string, creatorId: string, decision: "accepted" | "rejected") {
  await getCampaign(userId, campaignId, "brand")
  const supabase = await productDb()
  const updated = await supabase
    .from("campaign_applications")
    .update({ status: decision, updated_at: new Date().toISOString() })
    .eq("campaign_id", campaignId)
    .eq("creator_id", creatorId)
  if (updated.error) throw new ProductError("Could not update the application.")
  const creator = await supabase.from("creators").select("account_user_id").eq("id", creatorId).maybeSingle()
  const accountId = (creator.data as { account_user_id?: string } | null)?.account_user_id
  if (accountId) {
    await notify(supabase, {
      userId: accountId,
      title: decision === "accepted" ? "Application accepted" : "Application rejected",
      body: decision === "accepted" ? "A brand accepted your application." : "A brand declined your application.",
      href: `/creator/campaigns/${campaignId}`,
      dedupeKey: `application-${decision}-${campaignId}-${creatorId}`,
    })
  }
  await track(supabase, {
    userId,
    role: "brand",
    name: decision === "accepted" ? "creator_accepted" : "creator_rejected",
    entityType: "campaign",
    entityId: campaignId,
  })
}

export async function respondToInvitation(userId: string, campaignId: string, decision: "accepted" | "declined") {
  const creatorId = await creatorIdForUser(userId)
  const supabase = await productDb()
  const existing = await supabase
    .from("campaign_invitations")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("creator_id", creatorId)
    .maybeSingle()
  if (!existing.data || (existing.data as { status: string }).status !== "invited") {
    throw new ProductError("There is no open invitation for this campaign.")
  }
  await supabase
    .from("campaign_invitations")
    .update({ status: decision, responded_at: new Date().toISOString() })
    .eq("id", (existing.data as { id: string }).id)
  const campaign = await supabase.from("campaigns").select("user_id, name").eq("id", campaignId).maybeSingle()
  const brandUser = (campaign.data as { user_id?: string } | null)?.user_id
  if (brandUser) {
    await notify(supabase, {
      userId: brandUser,
      title: decision === "accepted" ? "Creator accepted" : "Creator declined",
      body: `${(campaign.data as { name?: string }).name ?? "A campaign"} — invitation ${decision}.`,
      href: `/brand/campaigns/${campaignId}`,
      dedupeKey: `invite-${decision}-${campaignId}-${creatorId}`,
    })
  }
  await track(supabase, {
    userId,
    role: "creator",
    name: decision === "accepted" ? "creator_accepted" : "creator_rejected",
    entityType: "campaign",
    entityId: campaignId,
  })
}

export async function getNegotiation(campaignId: string, creatorId: string) {
  const supabase = await productDb()
  const negotiation = await supabase.from("negotiations").select("*").eq("campaign_id", campaignId).eq("creator_id", creatorId).maybeSingle()
  if (!negotiation.data) return null
  const id = String((negotiation.data as { id: string }).id)
  const [messages, terms] = await Promise.all([
    supabase.from("negotiation_messages").select("*").eq("negotiation_id", id).order("created_at", { ascending: true }),
    supabase.from("negotiation_terms").select("*").eq("negotiation_id", id).order("version", { ascending: true }),
  ])
  return { negotiation: negotiation.data as Record<string, unknown>, messages: messages.data ?? [], terms: terms.data ?? [] }
}

export async function sendNegotiationMessage(userId: string, role: "brand" | "creator", campaignId: string, creatorId: string, body: string) {
  if (role === "brand") await getCampaign(userId, campaignId, "brand")
  const supabase = await productDb()
  let negotiation = await supabase.from("negotiations").select("*").eq("campaign_id", campaignId).eq("creator_id", creatorId).maybeSingle()
  if (!negotiation.data) {
    const created = await supabase.from("negotiations").insert({ campaign_id: campaignId, creator_id: creatorId, status: "open" }).select("*").maybeSingle()
    negotiation = created
  }
  if (!negotiation.data) throw new ProductError("Could not open the negotiation.")
  const text = body.trim()
  if (!text) throw new ProductError("Write a message first.")
  await supabase.from("negotiation_messages").insert({
    negotiation_id: (negotiation.data as { id: string }).id,
    author_id: userId,
    author_role: role,
    body: text,
  })
  const campaign = await supabase.from("campaigns").select("user_id, name").eq("id", campaignId).maybeSingle()
  const other =
    role === "brand"
      ? ((await supabase.from("creators").select("account_user_id").eq("id", creatorId).maybeSingle()).data as { account_user_id?: string } | null)
          ?.account_user_id
      : (campaign.data as { user_id?: string } | null)?.user_id
  if (other) {
    await notify(supabase, {
      userId: other,
      title: "Negotiation message",
      body: text.slice(0, 160),
      href: role === "brand" ? `/creator/campaigns/${campaignId}` : `/brand/campaigns/${campaignId}`,
      dedupeKey: `nego-msg-${(negotiation.data as { id: string }).id}-${Date.now()}`,
    })
  }
}

export async function proposeTerms(
  userId: string,
  campaignId: string,
  creatorId: string,
  terms: {
    rate: number | null
    currency: string
    deliverables: string
    timeline: string
    usageRights: string
    revisions: number | null
    postingDate: string
  }
) {
  const supabase = await productDb()
  let negotiation = await supabase.from("negotiations").select("*").eq("campaign_id", campaignId).eq("creator_id", creatorId).maybeSingle()
  if (!negotiation.data) {
    const created = await supabase.from("negotiations").insert({ campaign_id: campaignId, creator_id: creatorId, status: "open" }).select("*").maybeSingle()
    negotiation = created
  }
  if (!negotiation.data) throw new ProductError("Could not open the negotiation.")
  const id = String((negotiation.data as { id: string }).id)
  const latest = await supabase.from("negotiation_terms").select("version").eq("negotiation_id", id).order("version", { ascending: false }).limit(1).maybeSingle()
  const version = latest.data ? Number((latest.data as { version: number }).version) + 1 : 1
  const inserted = await supabase.from("negotiation_terms").insert({
    negotiation_id: id,
    version,
    rate: terms.rate,
    currency: terms.currency,
    deliverables: terms.deliverables,
    timeline: terms.timeline,
    usage_rights: terms.usageRights,
    revisions: terms.revisions,
    posting_date: terms.postingDate || null,
    proposed_by: userId,
  })
  if (inserted.error) throw new ProductError("Could not store the proposed terms.")
}

export async function finalizeTerms(userId: string, campaignId: string, creatorId: string) {
  await getCampaign(userId, campaignId, "brand")
  const room = await getNegotiation(campaignId, creatorId)
  if (!room) throw new ProductError("Propose terms before finalizing.")
  const latest = (room.terms as Record<string, unknown>[])[(room.terms as Record<string, unknown>[]).length - 1]
  if (!latest) throw new ProductError("Propose terms before finalizing.")
  const supabase = await productDb()
  await supabase
    .from("negotiations")
    .update({
      status: "agreed",
      finalized_terms: latest,
      finalized_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", (room.negotiation as { id: string }).id)
  const { campaign } = await getCampaign(userId, campaignId, "brand")
  if (campaign.lifecycle === "negotiation") await transition(userId, campaignId, "finalized")
  await track(supabase, { userId, role: "brand", name: "campaign_finalized", entityType: "campaign", entityId: campaignId })
  await ensureAffiliateLink(userId, campaignId, creatorId)
}

export async function sendBrief(
  userId: string,
  campaignId: string,
  creatorId: string | null,
  brief: {
    objective: string
    keyMessage: string
    productInformation: string
    talkingPoints: string
    prohibitedClaims: string
    deliverables: string
    contentFormat: string
    platform: string
    cta: string
    deadline: string
    usageRights: string
    references: string
    guidelines: string
  }
) {
  const { campaign } = await getCampaign(userId, campaignId, "brand")
  const supabase = await productDb()
  const now = new Date().toISOString()
  const existing = await supabase
    .from("campaign_briefs")
    .select("id")
    .eq("campaign_id", campaignId)
    .is("creator_id", creatorId)
    .maybeSingle()
  const payload = {
    campaign_id: campaignId,
    creator_id: creatorId,
    objective: brief.objective,
    key_message: brief.keyMessage,
    product_information: brief.productInformation,
    talking_points: brief.talkingPoints,
    prohibited_claims: brief.prohibitedClaims,
    deliverables: brief.deliverables,
    content_format: brief.contentFormat,
    platform: brief.platform,
    cta: brief.cta,
    deadline: brief.deadline || null,
    usage_rights: brief.usageRights,
    references_text: brief.references,
    guidelines: brief.guidelines,
    sent_by: userId,
    sent_at: now,
    updated_at: now,
  }
  if (existing.data) {
    await supabase.from("campaign_briefs").update(payload).eq("id", (existing.data as { id: string }).id)
  } else {
    const inserted = await supabase.from("campaign_briefs").insert(payload)
    if (inserted.error) throw new ProductError("Could not send the brief.")
  }
  if (creatorId) {
    await supabase.from("creator_delivery_times").upsert({
      campaign_id: campaignId,
      creator_id: creatorId,
      brief_received_at: now,
    })
    const creator = await supabase.from("creators").select("account_user_id").eq("id", creatorId).maybeSingle()
    const accountId = (creator.data as { account_user_id?: string } | null)?.account_user_id
    if (accountId) {
      await notify(supabase, {
        userId: accountId,
        title: "Brief received",
        body: `${campaign.name} sent a campaign brief.`,
        href: `/creator/campaigns/${campaignId}`,
        dedupeKey: `brief-${campaignId}-${creatorId}`,
      })
    }
  }
  if (campaign.lifecycle === "finalized") await transition(userId, campaignId, "brief_sent")
  await track(supabase, { userId, role: "brand", name: "brief_sent", entityType: "campaign", entityId: campaignId })
}

export async function acknowledgeBrief(userId: string, campaignId: string) {
  const creatorId = await creatorIdForUser(userId)
  const supabase = await productDb()
  const updated = await supabase
    .from("campaign_briefs")
    .update({ acknowledged_at: new Date().toISOString() })
    .eq("campaign_id", campaignId)
    .eq("creator_id", creatorId)
  if (updated.error) throw new ProductError("Could not acknowledge the brief.")
}

export async function submitContent(
  userId: string,
  campaignId: string,
  stage: "script" | "raw" | "final",
  input: { textBody: string; storagePath: string }
) {
  const creatorId = await creatorIdForUser(userId)
  const supabase = await productDb()
  const latest = await supabase
    .from("content_submissions")
    .select("version")
    .eq("campaign_id", campaignId)
    .eq("creator_id", creatorId)
    .eq("stage", stage)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle()
  const version = latest.data ? Number((latest.data as { version: number }).version) + 1 : 1
  const inserted = await supabase.from("content_submissions").insert({
    campaign_id: campaignId,
    creator_id: creatorId,
    stage,
    version,
    text_body: input.textBody,
    storage_path: input.storagePath || null,
    submitted_by: userId,
    status: "pending",
  })
  if (inserted.error) throw new ProductError("Could not submit that version.")
  const now = new Date().toISOString()
  const stamp =
    stage === "script" ? { script_submitted_at: now } : stage === "raw" ? { raw_submitted_at: now } : { final_submitted_at: now }
  await supabase.from("creator_delivery_times").upsert({ campaign_id: campaignId, creator_id: creatorId, ...stamp })
  const campaign = await supabase.from("campaigns").select("user_id, name, lifecycle").eq("id", campaignId).maybeSingle()
  const brandUser = (campaign.data as { user_id?: string } | null)?.user_id
  if (brandUser) {
    await notify(supabase, {
      userId: brandUser,
      title: "Content submission",
      body: `A ${stage} was submitted for ${(campaign.data as { name?: string }).name ?? "a campaign"}.`,
      href: `/brand/campaigns/${campaignId}`,
      dedupeKey: `submit-${campaignId}-${creatorId}-${stage}-${version}`,
    })
  }
  await track(supabase, { userId, role: "creator", name: "content_submitted", entityType: "campaign", entityId: campaignId, metadata: { stage, version } })
}

export async function reviewContent(
  userId: string,
  submissionId: string,
  decision: "approved" | "changes_requested" | "rejected",
  feedback: string
) {
  const supabase = await productDb()
  const submission = await supabase.from("content_submissions").select("*").eq("id", submissionId).maybeSingle()
  if (!submission.data) throw new ProductError("Submission not found.")
  const row = submission.data as Record<string, unknown>
  await getCampaign(userId, String(row.campaign_id), "brand")
  await supabase.from("content_reviews").insert({
    submission_id: submissionId,
    reviewer_id: userId,
    decision,
    feedback: feedback.trim(),
  })
  await supabase.from("content_submissions").update({ status: decision }).eq("id", submissionId)
  const now = new Date().toISOString()
  if (decision === "approved") {
    await advanceAfterApproval(userId, String(row.campaign_id), String(row.stage))
  }
  if (decision === "approved") {
    const stamp =
      row.stage === "script"
        ? { script_approved_at: now }
        : row.stage === "raw"
          ? { raw_approved_at: now }
          : { final_approved_at: now }
    await supabase.from("creator_delivery_times").upsert({
      campaign_id: String(row.campaign_id),
      creator_id: String(row.creator_id),
      ...stamp,
    })
  }
  const creator = await supabase.from("creators").select("account_user_id").eq("id", String(row.creator_id)).maybeSingle()
  const accountId = (creator.data as { account_user_id?: string } | null)?.account_user_id
  if (accountId) {
    const titles: Record<typeof decision, string> = {
      approved: `${row.stage} approved`,
      changes_requested: `${row.stage} changes requested`,
      rejected: `${row.stage} rejected`,
    }
    await notify(supabase, {
      userId: accountId,
      title: titles[decision],
      body: feedback.trim() || titles[decision],
      href: `/creator/campaigns/${row.campaign_id}`,
      dedupeKey: `review-${submissionId}-${decision}`,
    })
  }
  await track(supabase, { userId, role: "brand", name: "content_approved", entityType: "campaign", entityId: String(row.campaign_id), metadata: { decision, stage: row.stage } })
}

export async function schedulePublication(
  userId: string,
  role: "brand" | "creator",
  campaignId: string,
  creatorId: string,
  input: { platform: string; scheduledFor: string; postUrl: string }
) {
  if (role === "brand") await getCampaign(userId, campaignId, "brand")
  if (role === "creator") {
    const own = await creatorIdForUser(userId)
    if (own !== creatorId) throw new ProductError("You can only publish your own work.")
  }
  const supabase = await productDb()
  const now = new Date().toISOString()
  const status = input.postUrl.trim() ? "published" : "scheduled"
  const upserted = await supabase.from("publications").upsert(
    {
      campaign_id: campaignId,
      creator_id: creatorId,
      platform: input.platform,
      scheduled_for: input.scheduledFor || null,
      published_at: input.postUrl.trim() ? now : null,
      post_url: input.postUrl.trim() || null,
      status,
    },
    { onConflict: "campaign_id,creator_id,platform" }
  )
  if (upserted.error) throw new ProductError("Could not save the publication.")
  if (status === "published") {
    await supabase.from("creator_delivery_times").upsert({ campaign_id: campaignId, creator_id: creatorId, published_at: now })
    const campaign = await supabase.from("campaigns").select("user_id, name, lifecycle").eq("id", campaignId).maybeSingle()
    const brandUser = (campaign.data as { user_id?: string } | null)?.user_id
    if (brandUser) {
      await notify(supabase, {
        userId: brandUser,
        title: "Campaign published",
        body: `A post URL was recorded for ${(campaign.data as { name?: string }).name ?? "the campaign"}.`,
        href: `/brand/campaigns/${campaignId}`,
        dedupeKey: `published-${campaignId}-${creatorId}-${input.platform}`,
      })
    }
    if (role === "brand") {
      const { campaign } = await getCampaign(userId, campaignId, "brand")
      if (campaign.lifecycle === "final_video_review") await transition(userId, campaignId, "scheduled")
      const after = await getCampaign(userId, campaignId, "brand")
      if (after.campaign.lifecycle === "scheduled") await transition(userId, campaignId, "published")
    }
    await track(supabase, { userId, role, name: "campaign_published", entityType: "campaign", entityId: campaignId })
  } else if (role === "brand") {
    const { campaign } = await getCampaign(userId, campaignId, "brand")
    if (campaign.lifecycle === "final_video_review") await transition(userId, campaignId, "scheduled")
  }
}

export async function verifyPublication(userId: string, campaignId: string, creatorId: string, platform: string) {
  await getCampaign(userId, campaignId, "brand")
  const supabase = await productDb()
  await supabase
    .from("publications")
    .update({ status: "verified", verified_at: new Date().toISOString(), verified_by: userId })
    .eq("campaign_id", campaignId)
    .eq("creator_id", creatorId)
    .eq("platform", platform)
  const { campaign } = await getCampaign(userId, campaignId, "brand")
  if (campaign.lifecycle === "final_video_review") await transition(userId, campaignId, "scheduled")
  const after = await getCampaign(userId, campaignId, "brand")
  if (after.campaign.lifecycle === "scheduled") await transition(userId, campaignId, "published")
}

async function advanceAfterApproval(userId: string, campaignId: string, stage: string) {
  const { campaign } = await getCampaign(userId, campaignId, "brand")
  if (stage === "script") {
    if (campaign.lifecycle === "brief_sent") await transition(userId, campaignId, "script_review")
    const next = await getCampaign(userId, campaignId, "brand")
    if (next.campaign.lifecycle === "script_review") await transition(userId, campaignId, "raw_video_review")
    return
  }
  if (stage === "raw") {
    if (campaign.lifecycle === "script_review") await transition(userId, campaignId, "raw_video_review")
    const next = await getCampaign(userId, campaignId, "brand")
    if (next.campaign.lifecycle === "raw_video_review") await transition(userId, campaignId, "final_video_review")
    return
  }
  if (stage === "final" && campaign.lifecycle === "raw_video_review") {
    await transition(userId, campaignId, "final_video_review")
  }
}

export async function recordManualMetrics(
  userId: string,
  campaignId: string,
  creatorId: string,
  metrics: {
    platform: string
    impressions?: number | null
    reach?: number | null
    views?: number | null
    likes?: number | null
    comments?: number | null
    shares?: number | null
    saves?: number | null
    clicks?: number | null
    conversions?: number | null
    spend?: number | null
    revenue?: number | null
  }
) {
  await getCampaign(userId, campaignId, "brand")
  const supabase = await productDb()
  const inserted = await supabase.from("campaign_metrics").insert({
    campaign_id: campaignId,
    creator_id: creatorId,
    platform: metrics.platform,
    impressions: metrics.impressions ?? null,
    reach: metrics.reach ?? null,
    views: metrics.views ?? null,
    likes: metrics.likes ?? null,
    comments: metrics.comments ?? null,
    shares: metrics.shares ?? null,
    saves: metrics.saves ?? null,
    clicks: metrics.clicks ?? null,
    conversions: metrics.conversions ?? null,
    spend: metrics.spend ?? null,
    revenue: metrics.revenue ?? null,
    source: "manual",
    recorded_by: userId,
  })
  if (inserted.error) throw new ProductError("Could not store those metrics.")
}

export async function completeCampaign(userId: string, campaignId: string) {
  const { campaign } = await getCampaign(userId, campaignId, "brand")
  if (campaign.lifecycle !== "published") throw new ProductError("Publish the campaign before completing it.")
  await transition(userId, campaignId, "completed")
  const supabase = await productDb()
  const creators = await supabase.from("campaign_creators").select("creator_id").eq("campaign_id", campaignId).eq("relationship", "activated")
  for (const row of creators.data ?? []) {
    const creatorId = String((row as { creator_id: string }).creator_id)
    const times = await supabase.from("creator_delivery_times").select("*").eq("campaign_id", campaignId).eq("creator_id", creatorId).maybeSingle()
    const t = (times.data ?? {}) as Record<string, unknown>
    const mapped = {
      briefReceivedAt: t.brief_received_at ? String(t.brief_received_at) : null,
      scriptSubmittedAt: t.script_submitted_at ? String(t.script_submitted_at) : null,
      scriptApprovedAt: t.script_approved_at ? String(t.script_approved_at) : null,
      rawSubmittedAt: t.raw_submitted_at ? String(t.raw_submitted_at) : null,
      rawApprovedAt: t.raw_approved_at ? String(t.raw_approved_at) : null,
      finalSubmittedAt: t.final_submitted_at ? String(t.final_submitted_at) : null,
      finalApprovedAt: t.final_approved_at ? String(t.final_approved_at) : null,
      publishedAt: t.published_at ? String(t.published_at) : null,
    }
    const metrics = await supabase.from("campaign_metrics").select("*").eq("campaign_id", campaignId).eq("creator_id", creatorId)
    const first = (metrics.data?.[0] ?? {}) as Record<string, unknown>
    await supabase.from("creator_performance").insert({
      creator_id: creatorId,
      campaign_id: campaignId,
      campaign_category: campaign.categories[0] ?? null,
      campaign_objective: campaign.primaryGoal || null,
      content_type: campaign.contentTypes[0] ?? "campaign",
      views: first.views ?? null,
      reach: first.reach ?? null,
      engagement: first.likes == null && first.comments == null ? null : Number(first.likes ?? 0) + Number(first.comments ?? 0),
      likes: first.likes ?? null,
      comments: first.comments ?? null,
      shares: first.shares ?? null,
      saves: first.saves ?? null,
      clicks: first.clicks ?? null,
      conversions: first.conversions ?? null,
      revenue: first.revenue ?? null,
      creator_execution_hours: creatorControlledHours(mapped) || null,
      brand_waiting_hours: brandWaitingHours(mapped) || null,
      published_at: mapped.publishedAt,
    })
    await supabase
      .from("campaign_creators")
      .update({ selected: true, outcome: "completed", updated_at: new Date().toISOString() })
      .eq("campaign_id", campaignId)
      .eq("creator_id", creatorId)
    await refreshReliability(creatorId)
  }
  await notify(supabase, {
    userId,
    title: "Campaign completed",
    body: `${campaign.name} is marked complete. Performance history was updated from recorded data only.`,
    href: `/brand/campaigns/${campaignId}`,
    dedupeKey: `complete-${campaignId}`,
  })
  await track(supabase, { userId, role: "brand", name: "campaign_completed", entityType: "campaign", entityId: campaignId })
}

async function refreshReliability(creatorId: string) {
  const supabase = await productDb()
  const [accepted, completed, withdrawn, revisions, times] = await Promise.all([
    supabase.from("campaign_invitations").select("id", { count: "exact", head: true }).eq("creator_id", creatorId).eq("status", "accepted"),
    supabase.from("campaign_creators").select("id", { count: "exact", head: true }).eq("creator_id", creatorId).eq("outcome", "completed"),
    supabase.from("campaign_applications").select("id", { count: "exact", head: true }).eq("creator_id", creatorId).eq("status", "withdrawn"),
    supabase.from("content_reviews").select("id, decision, content_submissions!inner(creator_id)").eq("content_submissions.creator_id", creatorId).eq("decision", "changes_requested"),
    supabase.from("creator_delivery_times").select("*").eq("creator_id", creatorId),
  ])
  const hours = (times.data ?? []).map((row) => {
    const t = row as Record<string, unknown>
    return creatorControlledHours({
      briefReceivedAt: t.brief_received_at ? String(t.brief_received_at) : null,
      scriptSubmittedAt: t.script_submitted_at ? String(t.script_submitted_at) : null,
      scriptApprovedAt: t.script_approved_at ? String(t.script_approved_at) : null,
      rawSubmittedAt: t.raw_submitted_at ? String(t.raw_submitted_at) : null,
      rawApprovedAt: t.raw_approved_at ? String(t.raw_approved_at) : null,
      finalSubmittedAt: t.final_submitted_at ? String(t.final_submitted_at) : null,
      finalApprovedAt: t.final_approved_at ? String(t.final_approved_at) : null,
      publishedAt: t.published_at ? String(t.published_at) : null,
    })
  })
  const avg = hours.filter((value) => value > 0)
  await supabase.from("creator_reliability").upsert({
    creator_id: creatorId,
    accepted_campaigns: accepted.count ?? 0,
    completed_campaigns: completed.count ?? 0,
    withdrawn_campaigns: withdrawn.count ?? 0,
    revision_count: revisions.data?.length ?? 0,
    avg_creator_hours: avg.length ? avg.reduce((sum, value) => sum + value, 0) / avg.length : null,
    completion_rate: (accepted.count ?? 0) ? (completed.count ?? 0) / (accepted.count ?? 1) : null,
    computed_at: new Date().toISOString(),
  })
}

export async function openDispute(
  userId: string,
  input: { campaignId?: string; creatorId?: string; brandUserId?: string; subjectType: string; subjectId: string; reason: string }
) {
  const supabase = await productDb()
  const inserted = await supabase.from("disputes").insert({
    opened_by: userId,
    campaign_id: input.campaignId ?? null,
    creator_id: input.creatorId ?? null,
    brand_user_id: input.brandUserId ?? null,
    subject_type: input.subjectType,
    subject_id: input.subjectId,
    reason: input.reason.trim(),
  })
  if (inserted.error) throw new ProductError("Could not open the dispute.")
}

export async function listNotifications(userId: string) {
  const supabase = await productDb()
  const result = await supabase.from("notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(40)
  if (result.error) return []
  return (result.data ?? []) as Record<string, unknown>[]
}

export async function markNotificationRead(userId: string, id: string) {
  const supabase = await productDb()
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId)
}

export async function campaignWorkspace(userId: string, campaignId: string, role: "brand" | "creator" | "admin") {
  const { campaign, strategies } = await getCampaign(userId, campaignId, role)
  const supabase = await productDb()
  const creatorId = role === "creator" ? await creatorIdForUser(userId).catch(() => null) : null
  const [creators, applications, invitations, briefs, submissions, publications, events, metrics, affiliate] = await Promise.all([
    supabase.from("campaign_creators").select("*").eq("campaign_id", campaignId),
    supabase.from("campaign_applications").select("*").eq("campaign_id", campaignId),
    supabase.from("campaign_invitations").select("*").eq("campaign_id", campaignId),
    supabase.from("campaign_briefs").select("*").eq("campaign_id", campaignId),
    supabase.from("content_submissions").select("*").eq("campaign_id", campaignId).order("submitted_at", { ascending: false }),
    supabase.from("publications").select("*").eq("campaign_id", campaignId),
    supabase.from("campaign_events").select("*").eq("campaign_id", campaignId).order("created_at", { ascending: false }).limit(40),
    supabase.from("campaign_metrics").select("*").eq("campaign_id", campaignId),
    supabase.from("affiliate_campaigns").select("*").eq("campaign_id", campaignId).maybeSingle(),
  ])
  let publicCreators: Record<string, unknown>[] = []
  const ids = (creators.data ?? []).map((row) => String((row as { creator_id: string }).creator_id))
  if (ids.length) {
    const listed = await supabase.from("creators").select("id, name, handle, platform, country, niche, primary_category").in("id", ids)
    publicCreators = (listed.data ?? []) as Record<string, unknown>[]
  }
  const brand = await supabase.from("brands").select("id, company_name").eq("id", campaign.brandId).maybeSingle()
  return {
    campaign,
    strategies,
    creators: (creators.data ?? []) as Record<string, unknown>[],
    applications: (applications.data ?? []) as Record<string, unknown>[],
    invitations: (invitations.data ?? []) as Record<string, unknown>[],
    briefs: (briefs.data ?? []) as Record<string, unknown>[],
    submissions: (submissions.data ?? []) as Record<string, unknown>[],
    publications: (publications.data ?? []) as Record<string, unknown>[],
    events: (events.data ?? []) as Record<string, unknown>[],
    metrics: (metrics.data ?? []) as Record<string, unknown>[],
    affiliate: (affiliate.data as Record<string, unknown> | null) ?? null,
    publicCreators,
    brandName: String((brand.data as { company_name?: string } | null)?.company_name ?? "Brand"),
    viewerCreatorId: creatorId,
  }
}

export { campaignEvent }
