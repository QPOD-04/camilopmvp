"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin, requireBrandReady, requireCreatorReady, requireUser } from "@/lib/auth"
import { failure } from "@/lib/actions/shared"
import type { CampaignDraft } from "@/lib/product/campaigns"
import {
  activateCreator,
  approveStrategy,
  createProductCampaign,
  editStrategy,
  generateCampaignStrategy,
  inviteCreator,
  saveCampaignDraft,
  shortlistCreator,
} from "@/lib/product/campaigns"
import { upsertAffiliateSettings, recordAffiliateConversion } from "@/lib/product/affiliate"
import {
  applyToClippingJob,
  createClippingJob,
  decideClippingApplication,
  reviewClip,
  submitClip,
} from "@/lib/product/clipping"
import {
  acknowledgeBrief,
  applyToCampaign,
  completeCampaign,
  decideApplication,
  finalizeTerms,
  markNotificationRead,
  openDispute,
  proposeTerms,
  recordManualMetrics,
  respondToInvitation,
  reviewContent,
  schedulePublication,
  sendBrief,
  sendNegotiationMessage,
  submitContent,
  verifyPublication,
  withdrawApplication,
} from "@/lib/product/workflow"
import { decideMerge, moderateEntity, processPayout, resolveDispute } from "@/lib/product/admin"
import { searchPublicCreators } from "@/lib/product/matching"
import { ProductError } from "@/lib/product/core"

function refreshCampaign(id: string) {
  revalidatePath(`/brand/campaigns/${id}`)
  revalidatePath(`/creator/campaigns/${id}`)
  revalidatePath("/brand/campaigns")
  revalidatePath("/brand/dashboard")
  revalidatePath("/creator/dashboard")
  revalidatePath("/creator/discover")
  revalidatePath("/creator/applications")
  revalidatePath("/admin/campaigns")
}

function readDraft(form: FormData): CampaignDraft {
  const platforms = form.getAll("platforms").map(String)
  const categories = form.getAll("categories").map(String)
  const niches = form.getAll("niches").map(String).filter(Boolean)
  const contentTypes = form.getAll("contentTypes").map(String)
  const count = String(form.get("creatorCount") ?? "").trim()
  const budget = Number(form.get("budget") || 0)
  return {
    productType: (String(form.get("productType") || "influencer") as CampaignDraft["productType"]) || "influencer",
    name: String(form.get("name") ?? ""),
    objective: String(form.get("objective") ?? ""),
    productService: String(form.get("productService") ?? ""),
    description: String(form.get("description") ?? ""),
    targetAudience: String(form.get("targetAudience") ?? ""),
    geography: String(form.get("geography") ?? ""),
    platforms,
    categories,
    niches,
    contentTypes,
    durationWeeks: Number(form.get("durationWeeks") || 4),
    budget: Number.isFinite(budget) ? budget : 0,
    currency: String(form.get("currency") || "INR") === "USD" ? "USD" : "INR",
    creatorCount: count ? Number(count) : null,
    deliverables: String(form.get("deliverables") ?? ""),
    followerMin: String(form.get("followerMin") ?? "").trim() ? Number(form.get("followerMin")) : null,
    followerMax: String(form.get("followerMax") ?? "").trim() ? Number(form.get("followerMax")) : null,
    engagementMin: String(form.get("engagementMin") ?? "").trim() ? Number(form.get("engagementMin")) : null,
    engagementMax: String(form.get("engagementMax") ?? "").trim() ? Number(form.get("engagementMax")) : null,
    launchDate: String(form.get("launchDate") ?? ""),
    additionalRequirements: String(form.get("additionalRequirements") ?? ""),
    applicationDeadline: String(form.get("applicationDeadline") ?? ""),
    compensationModel: String(form.get("compensationModel") ?? "flat"),
    compensationAmount: String(form.get("compensationAmount") ?? "").trim() ? Number(form.get("compensationAmount")) : null,
  }
}

export async function createProductCampaignAction(formData: FormData) {
  const user = await requireBrandReady()
  try {
    const id = await createProductCampaign(user.id, readDraft(formData))
    refreshCampaign(id)
    return { ok: true as const, id }
  } catch (error) {
    return failure(error)
  }
}

export async function saveCampaignDraftAction(campaignId: string, formData: FormData) {
  const user = await requireBrandReady()
  try {
    await saveCampaignDraft(user.id, campaignId, readDraft(formData))
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function generateStrategyAction(campaignId: string) {
  const user = await requireBrandReady()
  try {
    await generateCampaignStrategy(user.id, campaignId)
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error, "Strategy generation failed. The draft is unchanged.")
  }
}

export async function editStrategyAction(campaignId: string, formData: FormData) {
  const user = await requireBrandReady()
  try {
    await editStrategy(user.id, campaignId, {
      notes: String(formData.get("notes") ?? ""),
    })
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function approveStrategyAction(campaignId: string) {
  const user = await requireBrandReady()
  try {
    await approveStrategy(user.id, campaignId)
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function shortlistCreatorAction(campaignId: string, creatorId: string) {
  const user = await requireBrandReady()
  try {
    await shortlistCreator(user.id, campaignId, creatorId)
    refreshCampaign(campaignId)
    revalidatePath("/brand/creators")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function inviteCreatorAction(campaignId: string, creatorId: string, formData: FormData) {
  const user = await requireBrandReady()
  try {
    await inviteCreator(user.id, campaignId, creatorId, String(formData.get("message") ?? ""))
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function activateCreatorAction(campaignId: string, creatorId: string, idempotencyKey: string) {
  const user = await requireBrandReady()
  try {
    const result = await activateCreator(user.id, campaignId, creatorId, idempotencyKey)
    refreshCampaign(campaignId)
    revalidatePath("/credits")
    return { ok: true as const, ...result }
  } catch (error) {
    return failure(error)
  }
}

export async function applyToCampaignAction(campaignId: string, formData: FormData) {
  const user = await requireCreatorReady()
  try {
    await applyToCampaign(user.id, campaignId, {
      message: String(formData.get("message") ?? ""),
      proposedRate: String(formData.get("proposedRate") ?? "").trim() ? Number(formData.get("proposedRate")) : null,
      proposedDeliverables: String(formData.get("proposedDeliverables") ?? ""),
    })
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function withdrawApplicationAction(campaignId: string) {
  const user = await requireCreatorReady()
  try {
    await withdrawApplication(user.id, campaignId)
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function decideApplicationAction(campaignId: string, creatorId: string, decision: "accepted" | "rejected") {
  const user = await requireBrandReady()
  try {
    await decideApplication(user.id, campaignId, creatorId, decision)
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function respondToInvitationAction(campaignId: string, decision: "accepted" | "declined") {
  const user = await requireCreatorReady()
  try {
    await respondToInvitation(user.id, campaignId, decision)
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function sendNegotiationMessageAction(campaignId: string, creatorId: string, formData: FormData) {
  const user = await requireUser()
  if (user.role !== "brand" && user.role !== "creator") return { ok: false as const, error: "Not allowed." }
  try {
    await sendNegotiationMessage(user.id, user.role, campaignId, creatorId, String(formData.get("body") ?? ""))
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function proposeTermsAction(campaignId: string, creatorId: string, formData: FormData) {
  const user = await requireUser()
  try {
    await proposeTerms(user.id, campaignId, creatorId, {
      rate: String(formData.get("rate") ?? "").trim() ? Number(formData.get("rate")) : null,
      currency: String(formData.get("currency") || "INR"),
      deliverables: String(formData.get("deliverables") ?? ""),
      timeline: String(formData.get("timeline") ?? ""),
      usageRights: String(formData.get("usageRights") ?? ""),
      revisions: String(formData.get("revisions") ?? "").trim() ? Number(formData.get("revisions")) : null,
      postingDate: String(formData.get("postingDate") ?? ""),
    })
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function finalizeTermsAction(campaignId: string, creatorId: string) {
  const user = await requireBrandReady()
  try {
    await finalizeTerms(user.id, campaignId, creatorId)
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function sendBriefAction(campaignId: string, creatorId: string | null, formData: FormData) {
  const user = await requireBrandReady()
  try {
    await sendBrief(user.id, campaignId, creatorId, {
      objective: String(formData.get("objective") ?? ""),
      keyMessage: String(formData.get("keyMessage") ?? ""),
      productInformation: String(formData.get("productInformation") ?? ""),
      talkingPoints: String(formData.get("talkingPoints") ?? ""),
      prohibitedClaims: String(formData.get("prohibitedClaims") ?? ""),
      deliverables: String(formData.get("deliverables") ?? ""),
      contentFormat: String(formData.get("contentFormat") ?? ""),
      platform: String(formData.get("platform") ?? ""),
      cta: String(formData.get("cta") ?? ""),
      deadline: String(formData.get("deadline") ?? ""),
      usageRights: String(formData.get("usageRights") ?? ""),
      references: String(formData.get("references") ?? ""),
      guidelines: String(formData.get("guidelines") ?? ""),
    })
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function acknowledgeBriefAction(campaignId: string) {
  const user = await requireCreatorReady()
  try {
    await acknowledgeBrief(user.id, campaignId)
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function submitContentAction(campaignId: string, stage: "script" | "raw" | "final", formData: FormData) {
  const user = await requireCreatorReady()
  try {
    await submitContent(user.id, campaignId, stage, {
      textBody: String(formData.get("textBody") ?? ""),
      storagePath: String(formData.get("storagePath") ?? ""),
    })
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function reviewContentAction(submissionId: string, campaignId: string, decision: "approved" | "changes_requested" | "rejected", formData: FormData) {
  const user = await requireBrandReady()
  try {
    await reviewContent(user.id, submissionId, decision, String(formData.get("feedback") ?? ""))
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function schedulePublicationAction(campaignId: string, creatorId: string, formData: FormData) {
  const user = await requireUser()
  if (user.role !== "brand" && user.role !== "creator") return { ok: false as const, error: "Not allowed." }
  try {
    await schedulePublication(user.id, user.role, campaignId, creatorId, {
      platform: String(formData.get("platform") ?? ""),
      scheduledFor: String(formData.get("scheduledFor") ?? ""),
      postUrl: String(formData.get("postUrl") ?? ""),
    })
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function verifyPublicationAction(campaignId: string, creatorId: string, platform: string) {
  const user = await requireBrandReady()
  try {
    await verifyPublication(user.id, campaignId, creatorId, platform)
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function recordMetricsAction(campaignId: string, creatorId: string, formData: FormData) {
  const user = await requireBrandReady()
  try {
    await recordManualMetrics(user.id, campaignId, creatorId, {
      platform: String(formData.get("platform") ?? ""),
      impressions: num(formData, "impressions"),
      reach: num(formData, "reach"),
      views: num(formData, "views"),
      likes: num(formData, "likes"),
      comments: num(formData, "comments"),
      shares: num(formData, "shares"),
      saves: num(formData, "saves"),
      clicks: num(formData, "clicks"),
      conversions: num(formData, "conversions"),
      spend: num(formData, "spend"),
      revenue: num(formData, "revenue"),
    })
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

function num(form: FormData, key: string) {
  const raw = String(form.get(key) ?? "").trim()
  if (!raw) return null
  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

export async function completeCampaignAction(campaignId: string) {
  const user = await requireBrandReady()
  try {
    await completeCampaign(user.id, campaignId)
    refreshCampaign(campaignId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function saveAffiliateSettingsAction(campaignId: string, formData: FormData) {
  const user = await requireBrandReady()
  try {
    await upsertAffiliateSettings(user.id, campaignId, {
      model: (String(formData.get("model") || "cpa") as "cpa" | "cpi" | "cps") || "cpa",
      commissionValue: Number(formData.get("commissionValue") || 0),
      currency: String(formData.get("currency") || "INR"),
      productKind: (String(formData.get("productKind") || "saas") as "digital" | "app" | "saas") || "saas",
      destinationUrl: String(formData.get("destinationUrl") ?? ""),
    })
    refreshCampaign(campaignId)
    revalidatePath("/brand/affiliate")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function recordConversionAction(formData: FormData) {
  const user = await requireBrandReady()
  try {
    await recordAffiliateConversion({
      code: String(formData.get("code") ?? ""),
      kind: (String(formData.get("kind") || "registration") as "registration" | "install" | "sale") || "registration",
      revenue: num(formData, "revenue"),
      idempotencyKey: String(formData.get("idempotencyKey") ?? crypto.randomUUID()),
      actorId: user.id,
    })
    revalidatePath("/brand/affiliate")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function createClippingJobAction(formData: FormData) {
  const user = await requireBrandReady()
  try {
    const id = await createClippingJob(user.id, {
      title: String(formData.get("title") ?? ""),
      description: String(formData.get("description") ?? ""),
      sourceUrl: String(formData.get("sourceUrl") ?? ""),
      requirements: String(formData.get("requirements") ?? ""),
      examples: String(formData.get("examples") ?? ""),
      clipsDesired: Number(formData.get("clipsDesired") || 1),
      payoutAmount: Number(formData.get("payoutAmount") || 0),
      currency: String(formData.get("currency") || "INR"),
      deadline: String(formData.get("deadline") ?? ""),
      platforms: formData.getAll("platforms").map(String),
      approvalCriteria: String(formData.get("approvalCriteria") ?? ""),
      campaignId: String(formData.get("campaignId") ?? "") || null,
    })
    revalidatePath("/brand/clipping")
    return { ok: true as const, id }
  } catch (error) {
    return failure(error)
  }
}

export async function applyToClippingJobAction(jobId: string, formData: FormData) {
  const user = await requireCreatorReady()
  try {
    await applyToClippingJob(user.id, jobId, String(formData.get("message") ?? ""))
    revalidatePath("/creator/clipping")
    revalidatePath("/brand/clipping")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function decideClippingApplicationAction(applicationId: string, decision: "approved" | "rejected") {
  const user = await requireBrandReady()
  try {
    await decideClippingApplication(user.id, applicationId, decision)
    revalidatePath("/brand/clipping")
    revalidatePath("/creator/clipping")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function submitClipAction(jobId: string, formData: FormData) {
  const user = await requireCreatorReady()
  try {
    await submitClip(user.id, jobId, {
      url: String(formData.get("url") ?? ""),
      notes: String(formData.get("notes") ?? ""),
      storagePath: String(formData.get("storagePath") ?? ""),
    })
    revalidatePath("/creator/clipping")
    revalidatePath("/brand/clipping")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function reviewClipAction(submissionId: string, decision: "approved" | "changes_requested" | "rejected", formData: FormData) {
  const user = await requireBrandReady()
  try {
    await reviewClip(user.id, submissionId, decision, String(formData.get("feedback") ?? ""))
    revalidatePath("/brand/clipping")
    revalidatePath("/creator/clipping")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function openDisputeAction(formData: FormData) {
  const user = await requireUser()
  try {
    await openDispute(user.id, {
      campaignId: String(formData.get("campaignId") ?? "") || undefined,
      creatorId: String(formData.get("creatorId") ?? "") || undefined,
      subjectType: String(formData.get("subjectType") ?? "campaign"),
      subjectId: String(formData.get("subjectId") ?? ""),
      reason: String(formData.get("reason") ?? ""),
    })
    revalidatePath("/admin/disputes")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function markNotificationReadAction(id: string) {
  const user = await requireUser()
  try {
    await markNotificationRead(user.id, id)
    revalidatePath("/brand/dashboard")
    revalidatePath("/creator/dashboard")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function searchCreatorsAction(formData: FormData) {
  await requireBrandReady()
  try {
    const rows = await searchPublicCreators({
      search: String(formData.get("search") ?? ""),
      platform: String(formData.get("platform") ?? ""),
      category: String(formData.get("category") ?? ""),
      country: String(formData.get("country") ?? ""),
      minFollowers: num(formData, "minFollowers"),
      maxFollowers: num(formData, "maxFollowers"),
      minEngagement: num(formData, "minEngagement"),
      limit: 20,
      offset: Number(formData.get("offset") || 0),
    })
    return { ok: true as const, rows }
  } catch (error) {
    return failure(error)
  }
}

export async function adminMergeAction(leftId: string, rightId: string, action: "merge" | "keep_separate" | "cancel", canonicalId?: string) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin only." }
  try {
    await decideMerge(admin.id, leftId, rightId, action, canonicalId)
    revalidatePath("/admin/creators/merges")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function adminPayoutAction(payoutId: string, status: "approved" | "processing" | "paid" | "failed", formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin only." }
  try {
    await processPayout(admin.id, payoutId, status, String(formData.get("reference") ?? ""))
    revalidatePath("/admin/payouts")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function adminResolveDisputeAction(disputeId: string, status: "resolved" | "dismissed", formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin only." }
  try {
    await resolveDispute(admin.id, disputeId, status, String(formData.get("resolution") ?? ""))
    revalidatePath("/admin/disputes")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function adminModerateAction(kind: "creator" | "brand" | "campaign", id: string, action: "deactivate" | "reactivate", formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin only." }
  try {
    await moderateEntity(admin.id, kind, id, action, String(formData.get("reason") ?? ""))
    revalidatePath("/admin")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export { ProductError }
