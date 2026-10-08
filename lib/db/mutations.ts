import { compareSync, hashSync } from "bcryptjs"
import { createHash, randomBytes } from "crypto"
import { CREDITS_PER_CREATOR, MIN_MATCH_SCORE, MIN_PUBLISHED_MATCHES, tierForFollowers } from "@/lib/domain/constants"
import type {
  Audience,
  BrandProfile,
  Campaign,
  CampaignTiming,
  Creator,
  Currency,
  Database,
  ManagedStatus,
  User,
  WorkflowStatus,
  CreatorInput,
} from "@/lib/domain/types"
import { planActivation } from "@/lib/credits/logic"
import { scoreCreator } from "@/lib/matching/score"
import { createStrategy } from "@/lib/strategy"
import { grantAccount, updateDb, viewDb } from "@/lib/db/store"
import { supabaseReady } from "@/lib/db/provider"
import { createSupabaseServer } from "@/lib/supabase/server"
import { accountFor, brandForUser, campaignFor, catalogRates, creatorViews } from "@/lib/db/records"

export class AppError extends Error {}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

export function toPublicUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    companyName: user.companyName,
    role: user.role,
    createdAt: user.createdAt,
    onboardingComplete: user.onboardingComplete,
    onboardingStatus: user.onboardingStatus,
    onboardingStep: user.onboardingStep,
    onboardingCompletedAt: user.onboardingCompletedAt,
    creatorLinkStatus: user.creatorLinkStatus,
  }
}

const EMPTY_AUDIENCE: Audience = {
  country: "",
  city: "",
  ageRanges: [],
  gender: "",
  language: "",
  interests: [],
  audienceType: [],
  businessModel: "",
  notes: "",
}

const EMPTY_TIMING: CampaignTiming = {
  startDate: "",
  launchDate: "",
  durationWeeks: 4,
  importantDates: "",
  desiredFirstPost: "",
}

export async function createAccount(input: {
  name?: string
  email: string
  password: string
  companyName?: string
  role?: "brand" | "creator"
}) {
  const email = input.email.trim().toLowerCase()
  const name = (input.name ?? "").trim() || email.split("@")[0]
  const companyName = (input.companyName ?? "").trim()
  const role = input.role === "creator" ? "creator" : "brand"
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError("Enter a valid email address.")
  if (input.password.length < 8) throw new AppError("Use at least 8 characters for the password.")
  const passwordHash = hashSync(input.password, 10)
  return updateDb((db) => {
    if (db.users.some((user) => user.email === email)) {
      throw new AppError("An account with that email already exists.")
    }
    const now = new Date()
    const user: User = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash,
      companyName,
      role,
      createdAt: now.toISOString(),
      onboardingComplete: false,
      onboardingStatus: "not_started",
      onboardingStep: 1,
      onboardingCompletedAt: null,
      creatorLinkStatus: null,
    }
    db.users.push(user)
    if (role === "brand") {
      grantAccount(db, user.id, "free", now, "signup_grant", "Opening allowance of 100 credits.")
    }
    return { user: toPublicUser(user), token: openSession(db, user.id, now) }
  })
}

function openSession(db: Database, userId: string, now: Date) {
  const token = randomBytes(32).toString("hex")
  db.sessions.push({
    id: crypto.randomUUID(),
    userId,
    tokenHash: hashToken(token),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 14 * 86_400_000).toISOString(),
  })
  return token
}

export async function authenticate(email: string, password: string) {
  const normalized = email.trim().toLowerCase()
  const user = await viewDb((db) => db.users.find((item) => item.email === normalized) ?? null)
  if (!user || !compareSync(password, user.passwordHash)) {
    throw new AppError("Email or password is incorrect.")
  }
  const token = await updateDb((db) => openSession(db, user.id, new Date()))
  return { user: toPublicUser(user), token }
}

export async function workspaceUser() {
  return viewDb((db) => {
    const user = db.users.find((item) => item.role === "admin") ?? db.users[0]
    return user ? toPublicUser(user) : null
  })
}

export async function userFromToken(token: string | undefined) {
  if (!token) return null
  const tokenHash = hashToken(token)
  return viewDb((db) => {
    const session = db.sessions.find((item) => item.tokenHash === tokenHash && new Date(item.expiresAt) > new Date())
    if (!session) return null
    const user = db.users.find((item) => item.id === session.userId)
    return user ? toPublicUser(user) : null
  })
}

export async function destroySession(token: string | undefined) {
  if (!token) return
  const tokenHash = hashToken(token)
  await updateDb((db) => {
    db.sessions = db.sessions.filter((session) => session.tokenHash !== tokenHash)
  })
}

export async function requestPasswordReset(email: string) {
  const normalized = email.trim().toLowerCase()
  return updateDb((db) => {
    const user = db.users.find((item) => item.email === normalized)
    if (!user) throw new AppError("We couldn't find an account with that email.")
    const token = randomBytes(24).toString("hex")
    const now = new Date()
    db.passwordResets.push({
      id: crypto.randomUUID(),
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(now.getTime() + 60 * 60 * 1000).toISOString(),
      usedAt: null,
    })
    return { token, email: user.email }
  })
}

export async function resetPassword(token: string, password: string) {
  if (password.length < 8) throw new AppError("Use at least 8 characters for the password.")
  const tokenHash = hashToken(token)
  await updateDb((db) => {
    const reset = db.passwordResets.find((item) => item.tokenHash === tokenHash && !item.usedAt)
    if (!reset || new Date(reset.expiresAt) < new Date()) throw new AppError("This reset link is invalid or expired.")
    const user = db.users.find((item) => item.id === reset.userId)
    if (!user) throw new AppError("This reset link is invalid or expired.")
    user.passwordHash = hashSync(password, 10)
    reset.usedAt = new Date().toISOString()
    db.sessions = db.sessions.filter((session) => session.userId !== user.id)
  })
}

export async function saveBrand(userId: string, input: {
  websiteUrl: string
  documentName: string
  documentText: string
  manualDescription: string
  profile: BrandProfile
}) {
  return updateDb((db) => {
    const now = new Date().toISOString()
    const existing = brandForUser(db, userId)
    const profile = { ...input.profile, confidence: input.profile.confidence ?? {} }
    if (existing) {
      existing.websiteUrl = input.websiteUrl
      existing.documentName = input.documentName
      existing.documentText = input.documentText
      existing.manualDescription = input.manualDescription
      existing.profile = profile
      existing.updatedAt = now
    } else {
      db.brands.push({
        id: crypto.randomUUID(),
        userId,
        websiteUrl: input.websiteUrl,
        documentName: input.documentName,
        documentText: input.documentText,
        manualDescription: input.manualDescription,
        profile,
        createdAt: now,
        updatedAt: now,
      })
    }
    const user = db.users.find((item) => item.id === userId)
    if (user) {
      user.onboardingComplete = true
      user.onboardingStatus = "completed"
      user.onboardingCompletedAt = now
    }
    return brandForUser(db, userId)
  })
}

export async function createCampaign(userId: string) {
  return updateDb((db) => {
    const brand = brandForUser(db, userId)
    if (!brand) throw new AppError("Tell us about the brand before creating a campaign.")
    const now = new Date().toISOString()
    const campaign: Campaign = {
      id: crypto.randomUUID(),
      userId,
      brandId: brand.id,
      name: `${brand.profile.brandName || brand.profile.product || "New"} campaign`,
      status: "draft",
      mode: "unset",
      primaryGoal: "",
      secondaryGoals: [],
      successDefinition: "",
      audience: {
        ...EMPTY_AUDIENCE,
        country: brand.profile.geographicAvailability.split(",")[0]?.trim() || "",
      },
      currency: "INR",
      budget: 0,
      creatorCountMode: "recommend",
      requestedCreatorCount: null,
      timing: { ...EMPTY_TIMING },
      strategy: null,
      sourcingRequestedAt: null,
      sourcingCompletedAt: null,
      shortlistApprovedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    db.campaigns.push(campaign)
    return campaign
  })
}

export interface CampaignPatch {
  name?: string
  primaryGoal?: string
  secondaryGoals?: string[]
  successDefinition?: string
  audience?: Audience
  currency?: Currency
  budget?: number
  creatorCountMode?: "specified" | "recommend"
  requestedCreatorCount?: number | null
  timing?: CampaignTiming
}

export function validateCampaign(campaign: Campaign) {
  if (!campaign.name.trim()) return "Name the campaign."
  if (!campaign.primaryGoal) return "Choose a primary goal."
  if (!campaign.audience.country) return "Choose a country."
  if (!campaign.budget || campaign.budget <= 0) return "Enter a budget greater than zero."
  if (campaign.creatorCountMode === "specified") {
    const count = campaign.requestedCreatorCount ?? 0
    if (count < 1 || count > 50) return "Enter a creator count between 1 and 50, or ask Camilot to recommend one."
  }
  if (!campaign.timing.durationWeeks || campaign.timing.durationWeeks < 1) return "Choose a campaign duration."
  return null
}

export async function updateCampaign(userId: string, campaignId: string, patch: CampaignPatch) {
  return updateDb((db) => {
    const campaign = campaignFor(db, campaignId, userId)
    if (!campaign) throw new AppError("Campaign not found.")
    Object.assign(campaign, patch, { updatedAt: new Date().toISOString() })
    if (patch.audience) campaign.audience = patch.audience
    if (patch.timing) campaign.timing = patch.timing
    return campaign
  })
}

export async function generateCampaign(userId: string, campaignId: string) {
  const snapshot = await viewDb((db) => {
    const campaign = campaignFor(db, campaignId, userId)
    if (!campaign) throw new AppError("Campaign not found.")
    const brand = db.brands.find((item) => item.id === campaign.brandId)
    if (!brand) throw new AppError("Brand profile is missing. Finish onboarding first.")
    const problem = validateCampaign(campaign)
    if (problem) throw new AppError(problem)
    return { campaign, brand, rates: catalogRates(db), creators: creatorViews(db) }
  })

  let strategy
  try {
    strategy = await createStrategy({
      brand: snapshot.brand.profile,
      primaryGoal: snapshot.campaign.primaryGoal,
      secondaryGoals: snapshot.campaign.secondaryGoals,
      successDefinition: snapshot.campaign.successDefinition,
      audience: snapshot.campaign.audience,
      currency: snapshot.campaign.currency,
      budget: snapshot.campaign.budget,
      creatorCountMode: snapshot.campaign.creatorCountMode,
      requestedCreatorCount: snapshot.campaign.requestedCreatorCount,
      timing: snapshot.campaign.timing,
      catalogRates: snapshot.rates,
    })
  } catch (error) {
    console.error(error)
    throw new AppError("Strategy generation failed. Nothing was changed. Try again.")
  }

  return updateDb((db) => {
    const campaign = campaignFor(db, campaignId, userId)
    if (!campaign) throw new AppError("Campaign not found.")
    const brand = db.brands.find((item) => item.id === campaign.brandId)
    if (!brand) throw new AppError("Brand profile is missing.")
    const now = new Date().toISOString()
    campaign.strategy = strategy
    const count = strategy.campaignSummary.recommendedCreatorCount
    const scored = creatorViews(db)
      .map((creator) => ({
        creator,
        fit: scoreCreator({
          creator,
          audience: campaign.audience,
          category: brand.profile.category || campaign.audience.interests[0] || "",
          currency: campaign.currency,
          budget: campaign.budget,
          creatorCount: count,
          strategy,
        }),
      }))
      .filter((row) => row.fit.overall >= MIN_MATCH_SCORE)
      .sort((a, b) => b.fit.overall - a.fit.overall)
    const publish = scored.length >= MIN_PUBLISHED_MATCHES
    const chosen = new Set(scored.slice(0, 12).map((row) => row.creator.id))

    db.campaignCreators = db.campaignCreators.filter((link) => {
      if (link.campaignId !== campaign.id) return true
      if (link.relationship !== "recommended") return true
      if (link.source !== "match") return true
      return chosen.has(link.creatorId)
    })

    for (const row of scored.slice(0, 12)) {
      const existing = db.campaignCreators.find(
        (link) => link.campaignId === campaign.id && link.creatorId === row.creator.id
      )
      if (existing) {
        existing.fit = row.fit
        if (existing.relationship === "recommended") {
          existing.visibility = publish ? "published" : "held"
        }
        existing.updatedAt = now
      } else {
        db.campaignCreators.push({
          id: crypto.randomUUID(),
          campaignId: campaign.id,
          creatorId: row.creator.id,
          relationship: "recommended",
          visibility: publish ? "published" : "held",
          source: "match",
          workflowStatus: "shortlisted",
          fit: row.fit,
          activatedAt: null,
          creditsCharged: 0,
          createdAt: now,
          updatedAt: now,
        })
      }
    }

    const hasActivation = db.campaignCreators.some(
      (link) => link.campaignId === campaign.id && link.relationship === "activated"
    )
    if (hasActivation) campaign.status = "active"
    else if (publish) {
      campaign.status = "recommendations_ready"
      campaign.sourcingCompletedAt = campaign.sourcingCompletedAt ?? now
    } else {
      campaign.status = "creator_sourcing"
      campaign.sourcingRequestedAt = now
      campaign.sourcingCompletedAt = null
    }
    campaign.updatedAt = now
    return campaign
  })
}

export async function setCreatorSaved(userId: string, creatorId: string, saved: boolean) {
  return updateDb((db) => {
    const creator = db.creators.find((item) => item.id === creatorId && item.status === "active")
    if (!creator) throw new AppError("Creator not found.")
    const existing = db.savedCreators.find((item) => item.userId === userId && item.creatorId === creatorId)
    if (saved && !existing) {
      db.savedCreators.push({
        id: crypto.randomUUID(),
        userId,
        creatorId,
        createdAt: new Date().toISOString(),
      })
    }
    if (!saved && existing) {
      db.savedCreators = db.savedCreators.filter((item) => item.id !== existing.id)
    }
    return saved
  })
}

export async function setShortlist(userId: string, campaignId: string, creatorId: string, shortlisted: boolean) {
  return updateDb((db) => {
    const campaign = campaignFor(db, campaignId, userId)
    if (!campaign) throw new AppError("Campaign not found.")
    const creator = creatorViews(db).find((item) => item.id === creatorId)
    if (!creator) throw new AppError("Creator not found.")
    const brand = db.brands.find((item) => item.id === campaign.brandId)
    let link = db.campaignCreators.find((item) => item.campaignId === campaignId && item.creatorId === creatorId)
    if (!shortlisted) {
      if (!link) return campaign
      if (link.relationship === "activated") {
        throw new AppError("Activated creators stay on the campaign. Credits already used are not returned.")
      }
      if (link.source === "match" || link.source === "admin") {
        link.relationship = "recommended"
        link.workflowStatus = "shortlisted"
        link.updatedAt = new Date().toISOString()
      } else {
        db.campaignCreators = db.campaignCreators.filter((item) => item.id !== link!.id)
      }
      return campaign
    }
    const fit =
      link?.fit ??
      scoreCreator({
        creator,
        audience: campaign.audience,
        category: brand?.profile.category || campaign.audience.interests[0] || creator.niche,
        currency: campaign.currency,
        budget: campaign.budget,
        creatorCount: campaign.strategy?.campaignSummary.recommendedCreatorCount || campaign.requestedCreatorCount || 6,
        strategy: campaign.strategy,
      })
    const now = new Date().toISOString()
    if (!link) {
      link = {
        id: crypto.randomUUID(),
        campaignId,
        creatorId,
        relationship: "shortlisted",
        visibility: "published",
        source: "brand",
        workflowStatus: "shortlisted",
        fit,
        activatedAt: null,
        creditsCharged: 0,
        createdAt: now,
        updatedAt: now,
      }
      db.campaignCreators.push(link)
    } else if (link.relationship !== "activated") {
      link.relationship = "shortlisted"
      link.visibility = "published"
      link.workflowStatus = "shortlisted"
      link.fit = fit
      link.updatedAt = now
    }
    return campaign
  })
}

export async function activateCreators(userId: string, campaignId: string, creatorIds: string[]) {
  const unique = [...new Set(creatorIds)]
  if (await supabaseReady()) return activateCreatorsRemote(userId, campaignId, unique)
  return updateDb((db) => {
    const campaign = campaignFor(db, campaignId, userId)
    if (!campaign?.strategy) throw new AppError("Generate a strategy before activating creators.")
    const account = accountFor(db, userId)
    if (!account) throw new AppError("Credit account is missing.")
    const pending = unique.filter((id) => {
      const link = db.campaignCreators.find((item) => item.campaignId === campaignId && item.creatorId === id)
      return link?.relationship !== "activated"
    })
    if (!pending.length) throw new AppError("Those creators are already activated.")
    const decision = planActivation(account.balance, pending.length)
    if (!decision.ok) throw new AppError(decision.error)
    const now = new Date()
    const brand = db.brands.find((item) => item.id === campaign.brandId)
    for (const creatorId of pending) {
      const creator = creatorViews(db).find((item) => item.id === creatorId)
      if (!creator) throw new AppError("One of the selected creators is no longer available.")
      let link = db.campaignCreators.find((item) => item.campaignId === campaignId && item.creatorId === creatorId)
      if (!link || link.relationship === "recommended") {
        const fit =
          link?.fit ??
          scoreCreator({
            creator,
            audience: campaign.audience,
            category: brand?.profile.category || creator.niche,
            currency: campaign.currency,
            budget: campaign.budget,
            creatorCount: campaign.strategy.campaignSummary.recommendedCreatorCount,
            strategy: campaign.strategy,
          })
        if (!link) {
          link = {
            id: crypto.randomUUID(),
            campaignId,
            creatorId,
            relationship: "shortlisted",
            visibility: "published",
            source: "brand",
            workflowStatus: "shortlisted",
            fit,
            activatedAt: null,
            creditsCharged: 0,
            createdAt: now.toISOString(),
            updatedAt: now.toISOString(),
          }
          db.campaignCreators.push(link)
        }
      }
      if (account.balance < CREDITS_PER_CREATOR) throw new AppError("Not enough credits to finish this activation.")
      account.balance -= CREDITS_PER_CREATOR
      account.usedThisCycle += CREDITS_PER_CREATOR
      account.updatedAt = now.toISOString()
      db.creditTransactions.push({
        id: crypto.randomUUID(),
        userId,
        accountId: account.id,
        campaignId,
        creatorId,
        amount: -CREDITS_PER_CREATOR,
        balanceAfter: account.balance,
        reason: "creator_activation",
        note: `Activated ${creator.name} on ${campaign.name}.`,
        createdAt: now.toISOString(),
      })
      link.relationship = "activated"
      link.visibility = "published"
      link.workflowStatus = "ready_to_contact"
      link.activatedAt = now.toISOString()
      link.creditsCharged = CREDITS_PER_CREATOR
      link.updatedAt = now.toISOString()
    }
    campaign.status = "active"
    campaign.shortlistApprovedAt = campaign.shortlistApprovedAt ?? now.toISOString()
    campaign.updatedAt = now.toISOString()
    return { balance: account.balance, activated: pending.length, cost: pending.length * CREDITS_PER_CREATOR }
  })
}

// Supabase mode: each creator is charged by spend_creator_activation(), which checks
// and debits the balance atomically. Only the campaign links are written here.
async function activateCreatorsRemote(userId: string, campaignId: string, creatorIds: string[]) {
  const pending = await viewDb((db) => {
    const campaign = campaignFor(db, campaignId, userId)
    if (!campaign?.strategy) throw new AppError("Generate a strategy before activating creators.")
    const account = accountFor(db, userId)
    if (!account) throw new AppError("Credit account is missing.")
    const ids = creatorIds.filter((id) => {
      const link = db.campaignCreators.find((item) => item.campaignId === campaignId && item.creatorId === id)
      return link?.relationship !== "activated"
    })
    if (!ids.length) throw new AppError("Those creators are already activated.")
    const decision = planActivation(account.balance, ids.length)
    if (!decision.ok) throw new AppError(decision.error)
    return ids
  })

  const supabase = await createSupabaseServer()
  if (!supabase) throw new AppError("Supabase is not configured.")
  const charged: string[] = []
  let balance = 0
  let failure = ""
  for (const creatorId of pending) {
    const spend = await supabase.rpc("spend_creator_activation", { p_campaign_id: campaignId, p_creator_id: creatorId })
    if (spend.error) {
      failure = /not enough credits/i.test(spend.error.message)
        ? "Not enough credits to finish this activation."
        : "One of the selected creators could not be activated."
      break
    }
    balance = Number((spend.data as { balance?: number } | null)?.balance ?? balance)
    charged.push(creatorId)
  }

  if (charged.length) {
    await updateDb((db) => {
      const campaign = campaignFor(db, campaignId, userId)
      if (!campaign?.strategy) return
      const brand = db.brands.find((item) => item.id === campaign.brandId)
      const now = new Date().toISOString()
      for (const creatorId of charged) {
        const creator = creatorViews(db, true).find((item) => item.id === creatorId)
        if (!creator) continue
        let link = db.campaignCreators.find((item) => item.campaignId === campaignId && item.creatorId === creatorId)
        if (!link) {
          link = {
            id: crypto.randomUUID(),
            campaignId,
            creatorId,
            relationship: "shortlisted",
            visibility: "published",
            source: "brand",
            workflowStatus: "shortlisted",
            fit: scoreCreator({
              creator,
              audience: campaign.audience,
              category: brand?.profile.category || creator.niche,
              currency: campaign.currency,
              budget: campaign.budget,
              creatorCount: campaign.strategy.campaignSummary.recommendedCreatorCount,
              strategy: campaign.strategy,
            }),
            activatedAt: null,
            creditsCharged: 0,
            createdAt: now,
            updatedAt: now,
          }
          db.campaignCreators.push(link)
        }
        link.relationship = "activated"
        link.visibility = "published"
        link.workflowStatus = "ready_to_contact"
        link.activatedAt = now
        link.creditsCharged = CREDITS_PER_CREATOR
        link.updatedAt = now
      }
      campaign.status = "active"
      campaign.shortlistApprovedAt = campaign.shortlistApprovedAt ?? now
      campaign.updatedAt = now
    })
  }

  if (failure) {
    throw new AppError(charged.length ? `${failure} ${charged.length} creator${charged.length === 1 ? " was" : "s were"} activated.` : failure)
  }
  return { balance, activated: charged.length, cost: charged.length * CREDITS_PER_CREATOR }
}

export async function setWorkflow(userId: string, campaignId: string, creatorId: string, status: WorkflowStatus) {
  return updateDb((db) => {
    const campaign = campaignFor(db, campaignId, userId)
    if (!campaign) throw new AppError("Campaign not found.")
    const link = db.campaignCreators.find((item) => item.campaignId === campaignId && item.creatorId === creatorId)
    if (!link || (link.relationship !== "activated" && link.relationship !== "shortlisted")) {
      throw new AppError("That creator is not on this campaign.")
    }
    link.workflowStatus = status
    link.updatedAt = new Date().toISOString()
    return link
  })
}

export async function setCampaignMode(userId: string, campaignId: string, mode: "self_serve" | "managed") {
  return updateDb((db) => {
    const campaign = campaignFor(db, campaignId, userId)
    if (!campaign) throw new AppError("Campaign not found.")
    campaign.mode = mode
    campaign.updatedAt = new Date().toISOString()
    return campaign
  })
}

export async function createManagedRequest(userId: string, input: {
  campaignId: string
  name: string
  email: string
  budget: number
  currency: Currency
  creatorCount: number
  deadline: string
  requirements: string
  notes: string
}) {
  if (!input.name.trim() || !input.email.trim()) throw new AppError("Name and email are required.")
  if (!input.deadline) throw new AppError("Add a deadline so a specialist knows the window.")
  return updateDb((db) => {
    const campaign = campaignFor(db, input.campaignId, userId)
    if (!campaign) throw new AppError("Campaign not found.")
    const now = new Date().toISOString()
    const request = {
      id: crypto.randomUUID(),
      userId,
      campaignId: campaign.id,
      name: input.name.trim(),
      email: input.email.trim(),
      budget: input.budget,
      currency: input.currency,
      creatorCount: input.creatorCount,
      deadline: input.deadline,
      requirements: input.requirements.trim(),
      notes: input.notes.trim(),
      status: "new" as const,
      createdAt: now,
      updatedAt: now,
    }
    db.managedRequests.push(request)
    campaign.mode = "managed"
    campaign.updatedAt = now
    return request
  })
}

export async function adminUpdateRequest(status: ManagedStatus, requestId: string) {
  return updateDb((db) => {
    const request = db.managedRequests.find((item) => item.id === requestId)
    if (!request) throw new AppError("Request not found.")
    request.status = status
    request.updatedAt = new Date().toISOString()
    return request
  })
}

export async function addAdminNote(authorId: string, targetType: "campaign" | "request" | "user" | "creator", targetId: string, body: string) {
  const note = body.trim()
  if (!note) throw new AppError("Write a note before saving.")
  return updateDb((db) => {
    const record = {
      id: crypto.randomUUID(),
      authorId,
      targetType,
      targetId,
      body: note,
      createdAt: new Date().toISOString(),
    }
    db.adminNotes.push(record)
    return record
  })
}

export async function publishSourcing(campaignId: string) {
  return updateDb((db) => {
    const campaign = campaignFor(db, campaignId)
    if (!campaign) throw new AppError("Campaign not found.")
    const links = db.campaignCreators.filter((link) => link.campaignId === campaignId)
    if (!links.length) throw new AppError("Add at least one creator before publishing the shortlist.")
    const now = new Date().toISOString()
    for (const link of links) {
      link.visibility = "published"
      link.updatedAt = now
    }
    const hasActivation = links.some((link) => link.relationship === "activated")
    campaign.status = hasActivation ? "active" : "recommendations_ready"
    campaign.sourcingCompletedAt = now
    campaign.updatedAt = now
    return campaign
  })
}

export async function adminAssignCreator(campaignId: string, creatorId: string) {
  return updateDb((db) => {
    const campaign = campaignFor(db, campaignId)
    if (!campaign) throw new AppError("Campaign not found.")
    const creator = creatorViews(db, true).find((item) => item.id === creatorId && item.status === "active")
    if (!creator) throw new AppError("Creator not found.")
    const brand = db.brands.find((item) => item.id === campaign.brandId)
    const existing = db.campaignCreators.find((link) => link.campaignId === campaignId && link.creatorId === creatorId)
    if (existing) {
      existing.visibility = "held"
      existing.source = existing.source === "brand" ? "brand" : "admin"
      existing.updatedAt = new Date().toISOString()
      return existing
    }
    const fit = scoreCreator({
      creator,
      audience: campaign.audience,
      category: brand?.profile.category || creator.niche,
      currency: campaign.currency,
      budget: campaign.budget || 1,
      creatorCount: campaign.strategy?.campaignSummary.recommendedCreatorCount || 6,
      strategy: campaign.strategy,
    })
    const now = new Date().toISOString()
    const link = {
      id: crypto.randomUUID(),
      campaignId,
      creatorId,
      relationship: "recommended" as const,
      visibility: "held" as const,
      source: "admin" as const,
      workflowStatus: "shortlisted" as const,
      fit,
      activatedAt: null,
      creditsCharged: 0,
      createdAt: now,
      updatedAt: now,
    }
    db.campaignCreators.push(link)
    if (campaign.status === "draft" || campaign.status === "strategy_ready") {
      campaign.status = "creator_sourcing"
      campaign.sourcingRequestedAt = campaign.sourcingRequestedAt ?? now
    }
    return link
  })
}

function applyCreator(db: Database, id: string, input: CreatorInput, createdAt: string) {
  const now = new Date().toISOString()
  const other = Math.max(0, 100 - input.audienceFemale - input.audienceMale)
  const creator: Creator = {
    id,
    name: input.name.trim(),
    handle: input.handle.trim().replace(/^@/, ""),
    platform: input.platform,
    country: input.country.trim(),
    city: input.city.trim(),
    niche: input.niche.trim(),
    subNiches: input.subNiches,
    tier: tierForFollowers(input.followers),
    languages: input.languages,
    contentFormats: input.contentFormats,
    creatorType: input.creatorType.trim() || "Creator",
    previousCategories: input.previousCategories,
    tags: input.tags,
    status: "active",
    isDemo: input.isDemo,
    createdAt,
    updatedAt: now,
  }
  const metrics = {
    creatorId: id,
    followers: input.followers,
    averageViews: input.averageViews,
    engagementRate: input.engagementRate,
    audienceAge: input.audienceAge || "25-34",
    audienceAgeMix: { [input.audienceAge || "25-34"]: 100 },
    audienceGender: {
      female: input.audienceFemale,
      male: input.audienceMale,
      other,
    },
    audienceGeography: [{ country: input.country, percent: 80 }, { country: "Other", percent: 20 }],
    averageVideoDurationSec: input.averageVideoDurationSec || 25,
    estimatedRateMin: input.rateMin,
    estimatedRateMax: input.rateMax,
    rateCurrency: input.rateCurrency,
    lastVerifiedAt: now.slice(0, 10),
  }
  const index = db.creators.findIndex((item) => item.id === id)
  if (index >= 0) db.creators[index] = creator
  else db.creators.push(creator)
  const metricIndex = db.creatorMetrics.findIndex((item) => item.creatorId === id)
  if (metricIndex >= 0) db.creatorMetrics[metricIndex] = metrics
  else db.creatorMetrics.push(metrics)
  db.creatorTags = db.creatorTags.filter((tag) => tag.creatorId !== id)
  for (const tag of input.tags) db.creatorTags.push({ creatorId: id, tag })
  return creator
}

export function assertCreatorInput(input: CreatorInput) {
  if (!input.name.trim() || !input.handle.trim()) throw new AppError("Name and handle are required.")
  if (!input.country.trim() || !input.niche.trim()) throw new AppError("Country and niche are required.")
  if (!["instagram", "youtube", "tiktok"].includes(input.platform)) throw new AppError("Platform must be Instagram, YouTube, or TikTok.")
  if (!Number.isFinite(input.followers) || input.followers < 0) throw new AppError("Follower count needs to be a number.")
  const gender = input.audienceFemale + input.audienceMale
  if (gender > 100) throw new AppError("Audience gender percentages can't add up to more than 100.")
}

export async function saveCreator(input: CreatorInput, creatorId?: string) {
  assertCreatorInput(input)
  return updateDb((db) => {
    const id = creatorId ?? crypto.randomUUID()
    const existing = db.creators.find((item) => item.id === id)
    return applyCreator(db, id, input, existing?.createdAt ?? new Date().toISOString())
  })
}

export async function removeCreator(creatorId: string) {
  return updateDb((db) => {
    const used = db.campaignCreators.some((link) => link.creatorId === creatorId && link.relationship === "activated")
    if (used) {
      const creator = db.creators.find((item) => item.id === creatorId)
      if (!creator) throw new AppError("Creator not found.")
      creator.status = "archived"
      creator.updatedAt = new Date().toISOString()
      return "archived" as const
    }
    db.creators = db.creators.filter((item) => item.id !== creatorId)
    db.creatorMetrics = db.creatorMetrics.filter((item) => item.creatorId !== creatorId)
    db.creatorTags = db.creatorTags.filter((item) => item.creatorId !== creatorId)
    db.savedCreators = db.savedCreators.filter((item) => item.creatorId !== creatorId)
    db.campaignCreators = db.campaignCreators.filter((item) => item.creatorId !== creatorId)
    return "deleted" as const
  })
}

export async function importCreators(rows: CreatorInput[]) {
  return updateDb((db) => {
    let created = 0
    let updated = 0
    const errors: string[] = []
    rows.forEach((row, index) => {
      try {
        assertCreatorInput(row)
        const handle = row.handle.trim().replace(/^@/, "").toLowerCase()
        const existing = db.creators.find(
          (item) => item.handle.toLowerCase() === handle && item.platform === row.platform
        )
        applyCreator(db, existing?.id ?? crypto.randomUUID(), { ...row, handle }, existing?.createdAt ?? new Date().toISOString())
        if (existing) updated += 1
        else created += 1
      } catch (error) {
        errors.push(`Row ${index + 2}: ${error instanceof Error ? error.message : "Invalid row"}`)
      }
    })
    return { created, updated, errors }
  })
}

export async function forceCreditCycle(userId: string) {
  return updateDb((db) => {
    const account = accountFor(db, userId)
    if (!account) throw new AppError("Credit account not found.")
    account.cycleEnd = new Date(Date.now() - 1000).toISOString()
    return account
  })
}

export async function updateProfile(userId: string, input: { name: string; companyName: string }) {
  if (!input.name.trim() || !input.companyName.trim()) throw new AppError("Name and company are required.")
  return updateDb((db) => {
    const user = db.users.find((item) => item.id === userId)
    if (!user) throw new AppError("Account not found.")
    user.name = input.name.trim()
    user.companyName = input.companyName.trim()
    return toPublicUser(user)
  })
}
