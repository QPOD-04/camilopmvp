import { viewDb } from "@/lib/db/store"
import { scoreCreator } from "@/lib/matching/score"
import { toPublicUser } from "@/lib/db/mutations"
import { accountFor, brandForUser, campaignFor, creatorViews, linksForCampaign } from "@/lib/db/records"

export async function creditSummary(userId: string) {
  return viewDb((db) => {
    const account = accountFor(db, userId)
    const transactions = db.creditTransactions
      .filter((transaction) => transaction.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const plan = db.plans.find((item) => item.id === account?.planId) ?? null
    return { account, transactions, plan, plans: db.plans }
  })
}

export async function dashboardData(userId: string) {
  return viewDb((db) => {
    const campaigns = db.campaigns
      .filter((campaign) => campaign.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    const requests = db.managedRequests
      .filter((request) => request.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const activeLinks = db.campaignCreators.filter(
      (link) => link.relationship === "activated" && campaigns.some((campaign) => campaign.id === link.campaignId)
    )
    return {
      campaigns,
      requests,
      brand: brandForUser(db, userId),
      credits: accountFor(db, userId),
      activeCreatorCount: activeLinks.length,
    }
  })
}

export async function campaignDetail(userId: string, campaignId: string, admin = false) {
  return viewDb((db) => {
    const campaign = campaignFor(db, campaignId, admin ? undefined : userId)
    if (!campaign) return null
    const brand = db.brands.find((item) => item.id === campaign.brandId) ?? null
    const owner = db.users.find((item) => item.id === campaign.userId) ?? null
    const links = linksForCampaign(db, campaign, { admin })
    const heldCount = db.campaignCreators.filter(
      (link) => link.campaignId === campaign.id && link.visibility === "held"
    ).length
    const requests = db.managedRequests.filter((request) => request.campaignId === campaign.id)
    const saved = new Set(db.savedCreators.filter((item) => item.userId === userId).map((item) => item.creatorId))
    const count = campaign.strategy?.campaignSummary.recommendedCreatorCount || campaign.requestedCreatorCount || 6
    const directory = creatorViews(db).map((creator) => {
      const link = db.campaignCreators.find((item) => item.campaignId === campaign.id && item.creatorId === creator.id) ?? null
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
    return { campaign, brand, owner, links, heldCount, requests, savedIds: [...saved], directory }
  })
}

export async function creatorDirectory(userId: string) {
  return viewDb((db) => {
    const saved = new Set(db.savedCreators.filter((item) => item.userId === userId).map((item) => item.creatorId))
    return {
      creators: creatorViews(db),
      savedIds: [...saved],
      campaigns: db.campaigns.filter((campaign) => campaign.userId === userId && campaign.strategy),
    }
  })
}

export async function creatorProfile(userId: string, creatorId: string) {
  return viewDb((db) => {
    const creator = creatorViews(db, true).find((item) => item.id === creatorId) ?? null
    if (!creator || (creator.status !== "active" && db.users.find((user) => user.id === userId)?.role !== "admin")) {
      return null
    }
    const saved = db.savedCreators.some((item) => item.userId === userId && item.creatorId === creatorId)
    const campaigns = db.campaigns
      .filter((campaign) => campaign.userId === userId)
      .map((campaign) => {
        const link = db.campaignCreators.find(
          (item) => item.campaignId === campaign.id && item.creatorId === creatorId && item.visibility === "published"
        )
        return { campaign, link: link ?? null }
      })
    return { creator, saved, campaigns }
  })
}

export async function adminOverview() {
  return viewDb((db) => ({
    users: db.users.length,
    campaigns: db.campaigns.length,
    sourcing: db.campaigns.filter((campaign) => campaign.status === "creator_sourcing").length,
    requests: db.managedRequests.filter((request) => request.status === "new" || request.status === "reviewing").length,
    creators: db.creators.filter((creator) => creator.status === "active").length,
  }))
}

export async function adminCampaigns() {
  return viewDb((db) =>
    db.campaigns
      .map((campaign) => ({
        campaign,
        user: db.users.find((user) => user.id === campaign.userId) ?? null,
        brand: db.brands.find((brand) => brand.id === campaign.brandId) ?? null,
        creators: db.campaignCreators.filter((link) => link.campaignId === campaign.id).length,
      }))
      .sort((a, b) => b.campaign.updatedAt.localeCompare(a.campaign.updatedAt))
  )
}

export async function adminUsers() {
  return viewDb((db) =>
    db.users
      .map((user) => ({
        user: toPublicUser(user),
        credits: accountFor(db, user.id),
        campaigns: db.campaigns.filter((campaign) => campaign.userId === user.id).length,
        requests: db.managedRequests.filter((request) => request.userId === user.id).length,
      }))
      .sort((a, b) => b.user.createdAt.localeCompare(a.user.createdAt))
  )
}

export async function adminRequests() {
  return viewDb((db) =>
    db.managedRequests
      .map((request) => ({
        request,
        user: db.users.find((user) => user.id === request.userId) ?? null,
        campaign: db.campaigns.find((campaign) => campaign.id === request.campaignId) ?? null,
        notes: db.adminNotes.filter((note) => note.targetType === "request" && note.targetId === request.id),
      }))
      .sort((a, b) => b.request.createdAt.localeCompare(a.request.createdAt))
  )
}

export async function adminCreators() {
  return viewDb((db) => creatorViews(db, true))
}

export async function adminCreator(id: string) {
  return viewDb((db) => creatorViews(db, true).find((creator) => creator.id === id) ?? null)
}

export async function adminNotesFor(targetType: "campaign" | "request" | "user" | "creator", targetId: string) {
  return viewDb((db) =>
    db.adminNotes
      .filter((note) => note.targetType === targetType && note.targetId === targetId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  )
}
