import type { CreatorView, FitScore } from "@/lib/domain/types"

export interface CreatorQuery {
  q?: string
  platform?: string
  country?: string
  city?: string
  niche?: string
  subNiche?: string
  followersMin?: number
  followersMax?: number
  engagementMin?: number
  viewsMin?: number
  audienceAge?: string
  audienceGender?: string
  audienceCountry?: string
  language?: string
  tier?: string
  contentType?: string
  minFit?: number
  savedOnly?: boolean
}

export interface FilterableCreator {
  creator: CreatorView
  fit?: FitScore | null
  saved?: boolean
}

function numberOrUndefined(value: string | undefined) {
  if (!value) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

export function parseCreatorQuery(params: Record<string, string | string[] | undefined>): CreatorQuery {
  const one = (key: string) => {
    const value = params[key]
    return Array.isArray(value) ? value[0] : value
  }
  return {
    q: one("q")?.trim() || undefined,
    platform: one("platform") || undefined,
    country: one("country") || undefined,
    city: one("city") || undefined,
    niche: one("niche") || undefined,
    subNiche: one("subNiche") || undefined,
    followersMin: numberOrUndefined(one("followersMin")),
    followersMax: numberOrUndefined(one("followersMax")),
    engagementMin: numberOrUndefined(one("engagementMin")),
    viewsMin: numberOrUndefined(one("viewsMin")),
    audienceAge: one("audienceAge") || undefined,
    audienceGender: one("audienceGender") || undefined,
    audienceCountry: one("audienceCountry") || undefined,
    language: one("language") || undefined,
    tier: one("tier") || undefined,
    contentType: one("contentType") || undefined,
    minFit: numberOrUndefined(one("minFit")),
    savedOnly: one("saved") === "1",
  }
}

export function applyCreatorFilters(rows: FilterableCreator[], query: CreatorQuery) {
  return rows.filter(({ creator, fit, saved }) => {
    if (query.savedOnly && !saved) return false
    if (query.platform && creator.platform !== query.platform) return false
    if (query.country && creator.country !== query.country) return false
    if (query.city && !creator.city.toLowerCase().includes(query.city.toLowerCase())) return false
    if (query.niche && creator.niche !== query.niche) return false
    if (query.subNiche && !creator.subNiches.some((item) => item.toLowerCase() === query.subNiche!.toLowerCase())) {
      return false
    }
    if (query.tier && creator.tier !== query.tier) return false
    if (query.language && !creator.languages.some((item) => item.toLowerCase() === query.language!.toLowerCase())) {
      return false
    }
    if (query.contentType && !creator.contentFormats.some((item) => item.toLowerCase().includes(query.contentType!.toLowerCase()))) {
      return false
    }
    const metrics = creator.metrics
    if (query.followersMin != null && metrics.followers < query.followersMin) return false
    if (query.followersMax != null && metrics.followers > query.followersMax) return false
    if (query.engagementMin != null && metrics.engagementRate < query.engagementMin) return false
    if (query.viewsMin != null && metrics.averageViews < query.viewsMin) return false
    if (query.audienceAge && (metrics.audienceAgeMix[query.audienceAge] ?? 0) < 25 && metrics.audienceAge !== query.audienceAge) {
      return false
    }
    if (query.audienceGender === "women" && metrics.audienceGender.female < 55) return false
    if (query.audienceGender === "men" && metrics.audienceGender.male < 55) return false
    if (query.audienceGender === "balanced") {
      const gap = Math.abs(metrics.audienceGender.female - metrics.audienceGender.male)
      if (gap > 20) return false
    }
    if (query.audienceCountry) {
      const share = metrics.audienceGeography.find((row) => row.country === query.audienceCountry)?.percent ?? 0
      if (share < 20 && creator.country !== query.audienceCountry) return false
    }
    if (query.minFit != null && (fit?.overall ?? 0) < query.minFit) return false
    if (query.q) {
      const blob = [
        creator.name,
        creator.handle,
        creator.niche,
        creator.city,
        creator.country,
        creator.creatorType,
        ...creator.subNiches,
        ...creator.tags,
      ]
        .join(" ")
        .toLowerCase()
      if (!blob.includes(query.q.toLowerCase())) return false
    }
    return true
  })
}
