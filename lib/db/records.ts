import type {
  Campaign,
  CampaignCreator,
  CreatorView,
  Database,
  FitScore,
  StrategyInput,
} from "@/lib/domain/types"

export function creatorViews(db: Database, includeArchived = false): CreatorView[] {
  return db.creators
    .filter((creator) => includeArchived || creator.status === "active")
    .map((creator) => {
      const metrics = db.creatorMetrics.find((row) => row.creatorId === creator.id)
      if (!metrics) return null
      return { ...creator, metrics }
    })
    .filter((creator): creator is CreatorView => Boolean(creator))
}

export function catalogRates(db: Database): StrategyInput["catalogRates"] {
  return creatorViews(db).flatMap((creator) => {
    const { estimatedRateMin, estimatedRateMax, rateCurrency } = creator.metrics
    if (estimatedRateMin == null || estimatedRateMax == null || !rateCurrency) return []
    return [
      {
        tier: creator.tier,
        currency: rateCurrency,
        min: estimatedRateMin,
        max: estimatedRateMax,
        country: creator.country,
      },
    ]
  })
}

export function accountFor(db: Database, userId: string) {
  return db.creditAccounts.find((account) => account.userId === userId) ?? null
}

export function brandForUser(db: Database, userId: string) {
  return db.brands.find((brand) => brand.userId === userId) ?? null
}

export function campaignFor(db: Database, campaignId: string, userId?: string) {
  return (
    db.campaigns.find((campaign) => campaign.id === campaignId && (userId ? campaign.userId === userId : true)) ??
    null
  )
}

export interface LinkedCreator {
  link: CampaignCreator
  creator: CreatorView
  fit: FitScore
}

export function linksForCampaign(db: Database, campaign: Campaign, opts?: { admin?: boolean }): LinkedCreator[] {
  const creators = creatorViews(db, true)
  return db.campaignCreators
    .filter((link) => link.campaignId === campaign.id)
    .filter((link) => opts?.admin || link.visibility === "published" || link.relationship !== "recommended")
    .map((link) => {
      const creator = creators.find((item) => item.id === link.creatorId)
      if (!creator) return null
      return { link, creator, fit: link.fit }
    })
    .filter((row): row is LinkedCreator => Boolean(row))
    .sort((a, b) => b.fit.overall - a.fit.overall)
}
