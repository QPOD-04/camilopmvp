import { planActivation, rollCycle } from "../lib/credits/logic"
import { generateStrategy } from "../lib/strategy/generate"
import { scoreCreator } from "../lib/matching/score"
import { applyCreatorFilters } from "../lib/creators/filter"
import { extractBrandProfile } from "../lib/brand/extract"
import { buildSeedCreators } from "../lib/creators/seed-data"
import type { Audience, CampaignTiming, CreatorView } from "../lib/domain/types"

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

const audience: Audience = {
  country: "India",
  city: "Mumbai",
  ageRanges: ["25-34"],
  gender: "Women",
  language: "English",
  interests: ["Beauty"],
  audienceType: ["Millennials"],
  businessModel: "B2C",
  notes: "",
}

const timing: CampaignTiming = {
  startDate: "2026-10-01",
  launchDate: "2026-10-10",
  durationWeeks: 4,
  importantDates: "",
  desiredFirstPost: "2026-10-08",
}

const base = {
  brand: {
    brandName: "Northglass",
    product: "Daily mineral SPF serum",
    category: "Beauty",
    valueProposition: "A light SPF that sits under makeup.",
    positioning: "",
    targetCustomer: "women 25-34",
    geographicAvailability: "India",
    priceAov: "₹899",
    tone: "Direct and practical",
    differentiators: "",
    benefits: "",
    competitors: "",
    confidence: {},
  },
  primaryGoal: "product_launch",
  secondaryGoals: ["ugc"],
  successDefinition: "Nine usable videos and a clear launch week.",
  audience,
  currency: "INR" as const,
  budget: 800000,
  creatorCountMode: "recommend" as const,
  requestedCreatorCount: null,
  timing,
  catalogRates: [],
}

const launch = generateStrategy(base)
const sales = generateStrategy({ ...base, primaryGoal: "sales", budget: 150000, currency: "INR" })
const forced = generateStrategy({
  ...base,
  creatorCountMode: "specified",
  requestedCreatorCount: 40,
  budget: 100000,
})
const us = generateStrategy({ ...base, audience: { ...audience, country: "United States", city: "" }, currency: "USD", budget: 20000 })

assert(launch.campaignSummary.recommendedCreatorCount > 0, "count")
assert(launch.recommendedCreatorMix.tiers.reduce((sum, tier) => sum + tier.count, 0) === launch.campaignSummary.recommendedCreatorCount, "tier sum")
assert(Math.abs(launch.budgetStrategy.allocations.reduce((sum, row) => sum + row.percent, 0) - 100) <= 1, "budget percents")
assert(sales.recommendedCreatorMix.tiers.some((tier) => tier.tier === "micro"), "sales uses micro")
assert(forced.campaignSummary.countDecision.toLowerCase().includes("asked"), "constraint explained")
assert(forced.campaignSummary.recommendedCreatorCount < 40, "count not blindly followed")
assert(us.recommendedCreatorMix.platformMix.some((row) => row.platform === "TikTok"), "us platforms")
assert(launch.campaignTimeline.phases.length === 7, "timeline")
assert(!launch.rationale.join(" ").toLowerCase().includes("guaranteed roi"), "no roi promise")

const seeded = buildSeedCreators()
assert(seeded.creators.length >= 50, "seed size")
assert(seeded.creators.every((creator) => creator.isDemo), "demo flag")
const beauty = seeded.creators.find((creator) => creator.niche === "Beauty" && creator.country === "India")
const gamer = seeded.creators.find((creator) => creator.niche === "Gaming" && creator.country === "United States")
assert(Boolean(beauty && gamer), "sample creators")

function view(id: string): CreatorView {
  const creator = seeded.creators.find((item) => item.id === id)!
  const metrics = seeded.creatorMetrics.find((item) => item.creatorId === id)!
  return { ...creator, metrics }
}

const beautyScore = scoreCreator({
  creator: view(beauty!.id),
  audience,
  category: "Beauty",
  currency: "INR",
  budget: 800000,
  creatorCount: 8,
  strategy: launch,
})
const gameScore = scoreCreator({
  creator: view(gamer!.id),
  audience,
  category: "Beauty",
  currency: "INR",
  budget: 800000,
  creatorCount: 8,
  strategy: launch,
})
assert(beautyScore.overall > gameScore.overall, "beauty outranks gaming for a beauty brief")
assert(beautyScore.reason.length > 20, "reason")

const filtered = applyCreatorFilters(
  seeded.creators.filter((creator) => creator.country === "India" && creator.niche === "Beauty").map((creator) => ({ creator: view(creator.id) })),
  { country: "India", niche: "Beauty", followersMin: 20000, followersMax: 200000, engagementMin: 3 }
)
assert(filtered.length > 0, "combined filters")

const profile = extractBrandProfile({
  companyName: "Northglass",
  manualText: "Northglass makes a mineral SPF serum for women in India. It costs ₹899.",
})
assert(profile.brandName === "Northglass", "brand name")
assert(profile.category === "Beauty", "category")
assert(profile.competitors === "", "no invented competitors")
assert(profile.confidence.competitors === "unavailable", "competitor confidence")

const cycle = rollCycle(
  { balance: 40, allowance: 100, usedThisCycle: 60, cycleStart: "2026-01-01T00:00:00.000Z", cycleEnd: "2026-01-31T00:00:00.000Z" },
  new Date("2026-02-02T00:00:00.000Z")
)
assert(cycle.changed, "cycle rolls")
assert(cycle.account.balance === 100, "no rollover")
assert(cycle.events[0].reason === "cycle_reset_expire" && cycle.events[0].amount === -40, "expire unused")
assert(cycle.events[1].reason === "cycle_grant" && cycle.events[1].amount === 100, "grant allowance")

const blocked = planActivation(15, 2)
assert(!blocked.ok, "cannot go below zero")
const allowed = planActivation(20, 2)
assert(allowed.ok && allowed.remaining === 0, "exact spend")

console.log("domain checks passed")
