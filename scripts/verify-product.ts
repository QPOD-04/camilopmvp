import { assertTransition, canTransition, lifecycleLabel, NEXT_ACTION } from "../lib/product/states"
import { brandWaitingHours, creatorControlledHours, explainMatch, emptyDraft } from "../lib/product/reasons"

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

assert(canTransition("draft", "strategy_generated"), "draft to strategy")
assert(!canTransition("draft", "published"), "no skip to published")
assert(canTransition("strategy_generated", "strategy_approved"), "approve")
assert(canTransition("strategy_approved", "creator_selection"), "to selection")
assert(canTransition("negotiation", "finalized"), "finalize")
assert(canTransition("published", "completed"), "complete")
assert(canTransition("paused", "cancelled"), "pause to cancel")
assert(!canTransition("archived", "draft"), "archived is terminal")

try {
  assertTransition("draft", "published")
  throw new Error("expected transition error")
} catch (error) {
  assert(error instanceof Error && error.message.includes("Cannot move"), "assertTransition message")
}

assert(lifecycleLabel("raw_video_review") === "raw video review", "label")
assert(NEXT_ACTION.draft.includes("strategy"), "next action")

const campaign = {
  ...emptyDraft(),
  platforms: ["instagram"],
  categories: ["Tech"],
  contentTypes: ["Reels"],
  productType: "influencer" as const,
  audience: { country: "India" },
  followerMin: 1000,
  engagementMin: 2,
  budget: 50000,
}
const creator = {
  platform: "instagram",
  country: "India",
  city: "Bengaluru",
  niche: "SaaS",
  primaryCategory: "Tech",
  contentTypes: ["Reels"],
  followers: 12000,
  averageViews: 4000,
  engagementRate: 3.2,
  reelRate: 8000,
  turnaroundDays: 5,
  availableForBrandDeals: true,
  availableForAffiliate: true,
  availableForClipping: false,
}
const reasons = explainMatch(campaign, creator)
assert(reasons.includes("Platform fit"), "platform reason")
assert(reasons.includes("Niche match"), "niche reason")
assert(reasons.includes("Geographic fit"), "geo reason")
assert(!reasons.some((item) => /\d{2,}/.test(item) && item.toLowerCase().includes("score")), "no raw score")

const hours = creatorControlledHours({
  briefReceivedAt: "2026-01-01T00:00:00.000Z",
  scriptSubmittedAt: "2026-01-01T10:00:00.000Z",
  scriptApprovedAt: "2026-01-03T10:00:00.000Z",
  rawSubmittedAt: "2026-01-03T16:00:00.000Z",
  rawApprovedAt: "2026-01-05T16:00:00.000Z",
  finalSubmittedAt: "2026-01-06T04:00:00.000Z",
  finalApprovedAt: "2026-01-08T04:00:00.000Z",
  publishedAt: "2026-01-08T08:00:00.000Z",
})
assert(hours === 10 + 6 + 12 + 4, `creator hours ${hours}`)
const waiting = brandWaitingHours({
  scriptSubmittedAt: "2026-01-01T10:00:00.000Z",
  scriptApprovedAt: "2026-01-03T10:00:00.000Z",
  rawSubmittedAt: "2026-01-03T16:00:00.000Z",
  rawApprovedAt: "2026-01-05T16:00:00.000Z",
  finalSubmittedAt: "2026-01-06T04:00:00.000Z",
  finalApprovedAt: "2026-01-08T04:00:00.000Z",
})
assert(waiting === 48 + 48 + 48, `brand wait ${waiting}`)

console.log("verify-product: ok")
