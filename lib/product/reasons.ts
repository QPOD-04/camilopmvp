export type CampaignForMatch = {
  platforms: string[]
  categories: string[]
  niches?: string[]
  contentTypes: string[]
  productType: "influencer" | "affiliate" | "clipping"
  audience: Record<string, unknown>
  followerMin: number | null
  engagementMin: number | null
  budget: number
}

export type PublicCreatorLite = {
  platform: string
  country: string
  city: string
  niche: string
  primaryCategory: string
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

export function explainMatch(campaign: CampaignForMatch, creator: PublicCreatorLite) {
  const reasons: string[] = []
  if (campaign.platforms.includes(creator.platform)) reasons.push("Platform fit")
  if (
    campaign.categories.some(
      (item) =>
        creator.primaryCategory.toLowerCase().includes(item.toLowerCase()) ||
        creator.niche.toLowerCase().includes(item.toLowerCase())
    )
  ) {
    reasons.push("Niche match")
  }
  if (campaign.audience.country && String(campaign.audience.country).toLowerCase() === creator.country.toLowerCase()) {
    reasons.push("Geographic fit")
  }
  if (campaign.followerMin && creator.followers && creator.followers >= campaign.followerMin) reasons.push("Follower range fit")
  if (campaign.engagementMin && creator.engagementRate && creator.engagementRate >= campaign.engagementMin) {
    reasons.push("Engagement fit")
  }
  if (campaign.productType === "affiliate" && creator.availableForAffiliate) reasons.push("Availability fit")
  else if (campaign.productType === "clipping" && creator.availableForClipping) reasons.push("Availability fit")
  else if (creator.availableForBrandDeals) reasons.push("Availability fit")
  if (
    campaign.contentTypes.some((item) =>
      creator.contentTypes.map((value) => value.toLowerCase()).includes(item.toLowerCase())
    )
  ) {
    reasons.push("Content type fit")
  }
  if (campaign.budget && creator.reelRate && creator.reelRate <= campaign.budget) reasons.push("Rate fit")
  if (!reasons.length) reasons.push("Eligible on required hard filters")
  return reasons
}

/** Creator-controlled hours only. Brand approval waits are excluded. */
export function creatorControlledHours(times: {
  briefReceivedAt?: string | null
  scriptSubmittedAt?: string | null
  scriptApprovedAt?: string | null
  rawSubmittedAt?: string | null
  rawApprovedAt?: string | null
  finalSubmittedAt?: string | null
  finalApprovedAt?: string | null
  publishedAt?: string | null
}) {
  const spans: [string | null | undefined, string | null | undefined][] = [
    [times.briefReceivedAt, times.scriptSubmittedAt],
    [times.scriptApprovedAt, times.rawSubmittedAt],
    [times.rawApprovedAt, times.finalSubmittedAt],
    [times.finalApprovedAt, times.publishedAt],
  ]
  let ms = 0
  for (const [start, end] of spans) {
    if (!start || !end) continue
    const a = new Date(start).getTime()
    const b = new Date(end).getTime()
    if (Number.isFinite(a) && Number.isFinite(b) && b > a) ms += b - a
  }
  return ms / 3_600_000
}

export function brandWaitingHours(times: {
  scriptSubmittedAt?: string | null
  scriptApprovedAt?: string | null
  rawSubmittedAt?: string | null
  rawApprovedAt?: string | null
  finalSubmittedAt?: string | null
  finalApprovedAt?: string | null
}) {
  const spans: [string | null | undefined, string | null | undefined][] = [
    [times.scriptSubmittedAt, times.scriptApprovedAt],
    [times.rawSubmittedAt, times.rawApprovedAt],
    [times.finalSubmittedAt, times.finalApprovedAt],
  ]
  let ms = 0
  for (const [start, end] of spans) {
    if (!start || !end) continue
    const a = new Date(start).getTime()
    const b = new Date(end).getTime()
    if (Number.isFinite(a) && Number.isFinite(b) && b > a) ms += b - a
  }
  return ms / 3_600_000
}

export type CampaignDraftShape = {
  productType: "influencer" | "affiliate" | "clipping"
  name: string
  objective: string
  productService: string
  description: string
  targetAudience: string
  geography: string
  platforms: string[]
  categories: string[]
  niches: string[]
  contentTypes: string[]
  durationWeeks: number
  budget: number
  currency: "INR" | "USD"
  creatorCount: number | null
  deliverables: string
  followerMin: number | null
  followerMax: number | null
  engagementMin: number | null
  engagementMax: number | null
  launchDate: string
  additionalRequirements: string
  applicationDeadline: string
  compensationModel: string
  compensationAmount: number | null
}

export function emptyDraft(): CampaignDraftShape {
  return {
    productType: "influencer",
    name: "",
    objective: "",
    productService: "",
    description: "",
    targetAudience: "",
    geography: "",
    platforms: [] as string[],
    categories: [] as string[],
    niches: [] as string[],
    contentTypes: [] as string[],
    durationWeeks: 4,
    budget: 0,
    currency: "INR" as const,
    creatorCount: null as number | null,
    deliverables: "",
    followerMin: null as number | null,
    followerMax: null as number | null,
    engagementMin: null as number | null,
    engagementMax: null as number | null,
    launchDate: "",
    additionalRequirements: "",
    applicationDeadline: "",
    compensationModel: "flat",
    compensationAmount: null as number | null,
  }
}
