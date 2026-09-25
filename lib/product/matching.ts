import "server-only"

import { scoreCreator } from "@/lib/matching/score"
import type { CampaignStrategy, CreatorView } from "@/lib/domain/types"
import { productDb } from "@/lib/product/core"
import type { ProductCampaign } from "@/lib/product/core"
import { explainMatch } from "@/lib/product/reasons"

export type PublicCreator = {
  id: string
  name: string
  handle: string
  platform: string
  country: string
  city: string
  niche: string
  primaryCategory: string
  creatorType: string
  languages: string[]
  contentTypes: string[]
  followers: number | null
  averageViews: number | null
  engagementRate: number | null
  reelRate: number | null
  turnaroundDays: number | null
  availableForBrandDeals: boolean | null
  availableForAffiliate: boolean | null
  availableForClipping: boolean | null
}

export type MatchRow = PublicCreator & {
  reasons: string[]
  fit: { overall?: number } & Record<string, unknown>
}

function toView(row: PublicCreator): CreatorView {
  return {
    id: row.id,
    name: row.name,
    handle: row.handle,
    platform: (row.platform as CreatorView["platform"]) || "instagram",
    country: row.country,
    city: row.city,
    niche: row.niche,
    subNiches: [],
    tier: "micro",
    languages: row.languages,
    contentFormats: row.contentTypes,
    creatorType: row.creatorType,
    previousCategories: [],
    tags: [],
    status: "active",
    isDemo: false,
    createdAt: "",
    updatedAt: "",
    metrics: {
      creatorId: row.id,
      followers: row.followers ?? 0,
      averageViews: row.averageViews ?? 0,
      engagementRate: row.engagementRate ?? 0,
      audienceAge: "",
      audienceAgeMix: {},
      audienceGender: { female: 0, male: 0, other: 0 },
      audienceGeography: [],
      averageVideoDurationSec: 0,
      estimatedRateMin: row.reelRate,
      estimatedRateMax: row.reelRate,
      rateCurrency: "INR",
      lastVerifiedAt: "",
    },
  }
}

export { explainMatch }

export async function searchPublicCreators(input: {
  search?: string
  platform?: string
  category?: string
  country?: string
  minFollowers?: number | null
  maxFollowers?: number | null
  minEngagement?: number | null
  limit?: number
  offset?: number
}) {
  const supabase = await productDb()
  const result = await supabase.rpc("brand_creator_search", {
    p_search: input.search ?? "",
    p_platform: input.platform ?? "",
    p_category: input.category ?? "",
    p_country: input.country ?? "",
    p_min_followers: input.minFollowers ?? null,
    p_max_followers: input.maxFollowers ?? null,
    p_min_engagement: input.minEngagement ?? null,
    p_limit: input.limit ?? 20,
    p_offset: input.offset ?? 0,
  })
  if (result.error) throw new Error("Could not search creators.")
  return ((result.data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ""),
    handle: String(row.handle ?? ""),
    platform: String(row.platform ?? ""),
    country: String(row.country ?? ""),
    city: String(row.city ?? ""),
    niche: String(row.niche ?? ""),
    primaryCategory: String(row.primary_category ?? ""),
    creatorType: String(row.creator_type ?? ""),
    languages: (row.languages as string[]) ?? [],
    contentTypes: (row.content_types as string[]) ?? [],
    followers: row.followers == null ? null : Number(row.followers),
    averageViews: row.average_views == null ? null : Number(row.average_views),
    engagementRate: row.engagement_rate == null ? null : Number(row.engagement_rate),
    reelRate: row.reel_rate == null ? null : Number(row.reel_rate),
    turnaroundDays: row.turnaround_days == null ? null : Number(row.turnaround_days),
    availableForBrandDeals: row.available_for_brand_deals == null ? null : Boolean(row.available_for_brand_deals),
    availableForAffiliate: row.available_for_affiliate == null ? null : Boolean(row.available_for_affiliate),
    availableForClipping: row.available_for_clipping == null ? null : Boolean(row.available_for_clipping),
  })) satisfies PublicCreator[]
}

export async function matchCreators(campaign: ProductCampaign, strategy: CampaignStrategy): Promise<MatchRow[]> {
  const rows = await searchPublicCreators({
    platform: campaign.platforms[0] ?? "",
    category: campaign.categories[0] ?? "",
    country: String(campaign.audience.country ?? ""),
    minFollowers: campaign.followerMin,
    maxFollowers: campaign.followerMax,
    minEngagement: campaign.engagementMin,
    limit: 40,
  })
  return rows
    .filter((row) => {
      if (campaign.productType === "affiliate" && row.availableForAffiliate === false) return false
      if (campaign.productType === "clipping" && row.availableForClipping === false) return false
      if (campaign.platforms.length && !campaign.platforms.includes(row.platform)) return false
      return true
    })
    .map((row) => {
      const fit = scoreCreator({
        creator: toView(row),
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
        category: campaign.categories[0] ?? row.niche,
        currency: campaign.currency === "USD" ? "USD" : "INR",
        budget: campaign.budget || 1,
        creatorCount: strategy.campaignSummary.recommendedCreatorCount,
        strategy,
      })
      return { ...row, reasons: explainMatch(campaign, row), fit: { ...fit } }
    })
    .sort((a, b) => Number((b.fit as { overall?: number }).overall ?? 0) - Number((a.fit as { overall?: number }).overall ?? 0))
}
