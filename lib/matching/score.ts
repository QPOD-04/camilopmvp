import { ADJACENT_NICHES, TIER_LABEL } from "@/lib/domain/constants"
import type {
  Audience,
  CampaignStrategy,
  CreatorTier,
  CreatorView,
  Currency,
  FitScore,
} from "@/lib/domain/types"
import { platformLabel } from "@/lib/format"

const ER_BENCH: Record<CreatorTier, number> = {
  nano: 5,
  micro: 3.2,
  mid: 1.8,
  macro: 1.2,
  mega: 0.9,
}

const VIEW_RATE: Record<CreatorTier, number> = {
  nano: 0.35,
  micro: 0.22,
  mid: 0.12,
  macro: 0.07,
  mega: 0.04,
}

function clamp(n: number) {
  return Math.max(0, Math.min(100, Math.round(n)))
}

function nicheScore(creator: CreatorView, category: string, interests: string[]) {
  const haystack = [creator.niche, ...creator.subNiches, ...creator.previousCategories, ...creator.tags].map((item) =>
    item.toLowerCase()
  )
  const wanted = [category, ...interests].filter(Boolean).map((item) => item.toLowerCase())
  if (!wanted.length) return 58
  if (wanted.some((item) => haystack.includes(item) || creator.niche.toLowerCase() === item)) return 94
  const adjacent = new Set(
    wanted.flatMap((item) => {
      const key = Object.keys(ADJACENT_NICHES).find((name) => name.toLowerCase() === item)
      return key ? ADJACENT_NICHES[key].map((name) => name.toLowerCase()) : []
    })
  )
  if (haystack.some((item) => adjacent.has(item))) return 70
  return 32
}

function audienceScore(creator: CreatorView, audience: Audience) {
  let score = 70
  const notes: string[] = []
  if (audience.ageRanges.length) {
    const mix = creator.metrics.audienceAgeMix
    const overlap = audience.ageRanges.reduce((sum, range) => sum + (mix[range] ?? 0), 0)
    if (overlap >= 50) {
      score += 18
      notes.push("age")
    } else if (overlap >= 30) score += 8
    else score -= 18
  }
  if (audience.gender === "Women") {
    if (creator.metrics.audienceGender.female >= 60) score += 12
    else if (creator.metrics.audienceGender.female < 40) score -= 16
  } else if (audience.gender === "Men") {
    if (creator.metrics.audienceGender.male >= 55) score += 12
    else if (creator.metrics.audienceGender.male < 35) score -= 16
  }
  if (audience.language) {
    const has = creator.languages.some((language) => language.toLowerCase() === audience.language.toLowerCase())
    score += has ? 8 : -12
  }
  if (audience.businessModel === "B2B" && !/professional|finance|tech|education|founder/i.test(creator.niche + creator.creatorType)) {
    score -= 10
  }
  return { score: clamp(score), strongAge: notes.includes("age") }
}

function geoScore(creator: CreatorView, audience: Audience) {
  if (!audience.country) return 60
  let score = creator.country === audience.country ? 88 : 28
  const audienceShare = creator.metrics.audienceGeography.find((row) => row.country === audience.country)?.percent ?? 0
  if (audienceShare >= 50) score += 8
  else if (creator.country !== audience.country && audienceShare >= 25) score += 20
  if (audience.city && creator.city.toLowerCase() === audience.city.toLowerCase()) score += 6
  return clamp(score)
}

function contentScore(creator: CreatorView, strategy: CampaignStrategy | null) {
  if (!strategy) return 60
  const platforms = strategy.recommendedCreatorMix.platformMix.map((row) => row.platform.toLowerCase())
  const creatorPlatform = platformLabel(creator.platform).toLowerCase()
  let score = platforms.includes(creatorPlatform) ? 78 : 42
  const formats = creator.contentFormats.map((format) => format.toLowerCase())
  const wantsShort = /reel|short|tiktok|story/i.test(strategy.contentStrategy.formats.map((row) => row.name + row.detail).join(" "))
  if (wantsShort && formats.some((format) => /reel|short|tiktok|story/.test(format))) score += 14
  const duration = creator.metrics.averageVideoDurationSec
  if (duration >= 12 && duration <= 45) score += 6
  if (duration > 90 && wantsShort) score -= 8
  return clamp(score)
}

function performanceScore(creator: CreatorView) {
  const bench = ER_BENCH[creator.tier]
  const erDelta = creator.metrics.engagementRate - bench
  let score = 62 + erDelta * 14
  const expected = VIEW_RATE[creator.tier]
  const actual = creator.metrics.followers > 0 ? creator.metrics.averageViews / creator.metrics.followers : 0
  if (expected > 0) score += Math.max(-15, Math.min(15, ((actual - expected) / expected) * 20))
  return clamp(score)
}

function budgetScore(creator: CreatorView, budget: number, creatorCount: number, currency: Currency) {
  const min = creator.metrics.estimatedRateMin
  const max = creator.metrics.estimatedRateMax
  if (min == null || max == null || creator.metrics.rateCurrency !== currency || creatorCount < 1) return 64
  const perCreator = budget / creatorCount
  const midpoint = (min + max) / 2
  if (midpoint <= perCreator * 1.15) return 88
  if (midpoint <= perCreator * 1.8) return 68
  if (min > perCreator * 2.2) return 34
  return 52
}

function tierScore(creator: CreatorView, strategy: CampaignStrategy | null) {
  if (!strategy) return 60
  const planned = strategy.recommendedCreatorMix.tiers.find((tier) => tier.tier === creator.tier)
  if (!planned) return 38
  return clamp(70 + planned.percent / 2)
}

function reason(parts: { label: string; score: number; text: string }[], creator: CreatorView) {
  const ranked = [...parts].sort((a, b) => b.score - a.score)
  const strong = ranked.filter((part) => part.score >= 75).slice(0, 3)
  const weak = ranked.find((part) => part.score < 50)
  const lead = strong.length
    ? strong.map((part) => part.text).join(", ")
    : ranked[0]
      ? ranked[0].text
      : "a partial match to the brief"
  const caveat = weak ? ` ${weak.label} is weaker, so treat the fit as partial.` : ""
  const sentence = `${lead.charAt(0).toUpperCase()}${lead.slice(1)}.${caveat}`
  return sentence.replace(/\s+/g, " ").trim() || `${creator.name} is a partial match to the brief.`
}

export function scoreCreator(input: {
  creator: CreatorView
  audience: Audience
  category: string
  currency: Currency
  budget: number
  creatorCount: number
  strategy: CampaignStrategy | null
}): FitScore {
  const audience = audienceScore(input.creator, input.audience)
  const niche = nicheScore(input.creator, input.category, input.audience.interests)
  const content = contentScore(input.creator, input.strategy)
  const geographic = geoScore(input.creator, input.audience)
  const performance = performanceScore(input.creator)
  const budget = budgetScore(input.creator, input.budget, input.creatorCount, input.currency)
  const tier = tierScore(input.creator, input.strategy)

  const overall = clamp(
    niche * 0.22 +
      audience.score * 0.18 +
      geographic * 0.16 +
      content * 0.14 +
      performance * 0.14 +
      budget * 0.08 +
      tier * 0.08
  )

  const genderText =
    input.audience.gender === "Women"
      ? `audience skews ${input.creator.metrics.audienceGender.female}% women`
      : input.audience.gender === "Men"
        ? `audience skews ${input.creator.metrics.audienceGender.male}% men`
        : "audience mix is broad enough for an open gender brief"

  const text = reason(
    [
      {
        label: "Niche",
        score: niche,
        text: `direct relevance to ${input.category || input.creator.niche.toLowerCase()}`,
      },
      {
        label: "Audience",
        score: audience.score,
        text: audience.strongAge
          ? `age overlap with ${input.audience.ageRanges.join(" and ")} and ${genderText}`
          : genderText,
      },
      {
        label: "Geography",
        score: geographic,
        text:
          input.creator.country === input.audience.country
            ? `based in ${input.creator.city}, ${input.creator.country}`
            : `audience geography versus ${input.audience.country || "the brief"}`,
      },
      {
        label: "Content",
        score: content,
        text: `consistent ${input.creator.contentFormats[0] || "short-form"} performance on ${platformLabel(input.creator.platform)}`,
      },
      {
        label: "Performance",
        score: performance,
        text: `${input.creator.metrics.engagementRate.toFixed(1)}% engagement for a ${TIER_LABEL[input.creator.tier].toLowerCase()} creator`,
      },
      {
        label: "Budget",
        score: budget,
        text: "recorded rate range sits inside a share of this budget",
      },
      {
        label: "Tier",
        score: tier,
        text: `${TIER_LABEL[input.creator.tier]} follower band matches the recommended mix`,
      },
    ],
    input.creator
  )

  return {
    overall,
    audienceFit: audience.score,
    nicheFit: niche,
    contentFit: content,
    geographicFit: geographic,
    performanceFit: performance,
    budgetFit: budget,
    tierFit: tier,
    reason: text,
  }
}
