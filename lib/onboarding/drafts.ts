import type { Platform } from "@/lib/domain/types"

export type BrandOnboardingDraft = {
  contactName: string
  contactRole: string
  phone: string
  companyName: string
  website: string
  industry: string
  companySize: string
  country: string
  city: string
  description: string
  primaryObjective: string
  productsServices: string
  targetAudience: string
  campaignTypes: string[]
}

export type CreatorSocialDraft = {
  platform: Platform
  handle: string
  url: string
}

export type CreatorOnboardingDraft = {
  fullName: string
  displayName: string
  country: string
  state: string
  city: string
  languages: string[]
  bio: string
  creatorType: string
  primaryCategory: string
  secondaryCategories: string[]
  niche: string
  contentTypes: string[]
  platforms: CreatorSocialDraft[]
  audienceGender: string
  ageGroups: string[]
  audienceGeo: string
  audienceLanguages: string[]
  audienceInterests: string
  currency: string
  reelRate: string
  storyRate: string
  postRate: string
  youtubeVideoRate: string
  youtubeShortRate: string
  turnaroundDays: string
  brandDeals: boolean | null
  affiliate: boolean | null
  clipping: boolean | null
}

export const EMPTY_BRAND_DRAFT: BrandOnboardingDraft = {
  contactName: "",
  contactRole: "",
  phone: "",
  companyName: "",
  website: "",
  industry: "",
  companySize: "",
  country: "",
  city: "",
  description: "",
  primaryObjective: "",
  productsServices: "",
  targetAudience: "",
  campaignTypes: [],
}

export const EMPTY_CREATOR_DRAFT: CreatorOnboardingDraft = {
  fullName: "",
  displayName: "",
  country: "",
  state: "",
  city: "",
  languages: [],
  bio: "",
  creatorType: "",
  primaryCategory: "",
  secondaryCategories: [],
  niche: "",
  contentTypes: [],
  platforms: [],
  audienceGender: "",
  ageGroups: [],
  audienceGeo: "",
  audienceLanguages: [],
  audienceInterests: "",
  currency: "INR",
  reelRate: "",
  storyRate: "",
  postRate: "",
  youtubeVideoRate: "",
  youtubeShortRate: "",
  turnaroundDays: "",
  brandDeals: null,
  affiliate: null,
  clipping: null,
}

function text(value: unknown) {
  return typeof value === "string" ? value : ""
}

function list(value: unknown) {
  return Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : []
}

export function parseBrandDraft(value: unknown): BrandOnboardingDraft {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {}
  return {
    ...EMPTY_BRAND_DRAFT,
    contactName: text(raw.contactName),
    contactRole: text(raw.contactRole),
    phone: text(raw.phone),
    companyName: text(raw.companyName),
    website: text(raw.website),
    industry: text(raw.industry),
    companySize: text(raw.companySize),
    country: text(raw.country),
    city: text(raw.city),
    description: text(raw.description),
    primaryObjective: text(raw.primaryObjective),
    productsServices: text(raw.productsServices),
    targetAudience: text(raw.targetAudience),
    campaignTypes: list(raw.campaignTypes),
  }
}

export function parseCreatorDraft(value: unknown): CreatorOnboardingDraft {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {}
  const platforms = Array.isArray(raw.platforms)
    ? raw.platforms
        .map((entry) => {
          const item = entry && typeof entry === "object" ? (entry as Record<string, unknown>) : {}
          const platform = item.platform
          if (platform !== "instagram" && platform !== "youtube" && platform !== "tiktok") return null
          return { platform, handle: text(item.handle), url: text(item.url) }
        })
        .filter((entry): entry is CreatorSocialDraft => Boolean(entry))
    : []
  return {
    ...EMPTY_CREATOR_DRAFT,
    fullName: text(raw.fullName),
    displayName: text(raw.displayName),
    country: text(raw.country),
    state: text(raw.state),
    city: text(raw.city),
    languages: list(raw.languages),
    bio: text(raw.bio),
    creatorType: text(raw.creatorType),
    primaryCategory: text(raw.primaryCategory),
    secondaryCategories: list(raw.secondaryCategories),
    niche: text(raw.niche),
    contentTypes: list(raw.contentTypes),
    platforms,
    audienceGender: text(raw.audienceGender),
    ageGroups: list(raw.ageGroups),
    audienceGeo: text(raw.audienceGeo),
    audienceLanguages: list(raw.audienceLanguages),
    audienceInterests: text(raw.audienceInterests),
    currency: text(raw.currency) || "INR",
    reelRate: text(raw.reelRate),
    storyRate: text(raw.storyRate),
    postRate: text(raw.postRate),
    youtubeVideoRate: text(raw.youtubeVideoRate),
    youtubeShortRate: text(raw.youtubeShortRate),
    turnaroundDays: text(raw.turnaroundDays),
    brandDeals: typeof raw.brandDeals === "boolean" ? raw.brandDeals : null,
    affiliate: typeof raw.affiliate === "boolean" ? raw.affiliate : null,
    clipping: typeof raw.clipping === "boolean" ? raw.clipping : null,
  }
}
