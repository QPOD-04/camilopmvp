/**
 * Shared shape of an admin creator-database query.
 *
 * Lives outside the data layer so the filter bar (a client component) can name the sort
 * options without importing the Supabase server client.
 */

export const CREATOR_SORTS = [
  { value: "creator_code", label: "Creator code" },
  { value: "name", label: "Name" },
  { value: "followers", label: "Followers" },
  { value: "subscribers", label: "Subscribers" },
  { value: "engagement", label: "Engagement rate" },
  { value: "views", label: "Average views" },
  { value: "rate", label: "Reel rate" },
  { value: "turnaround", label: "Turnaround" },
  { value: "added", label: "Recently added" },
  { value: "updated", label: "Recently updated" },
] as const

export type CreatorSort = (typeof CREATOR_SORTS)[number]["value"]

/** Which sorts read better newest-first when the operator has not picked a direction. */
export const DEFAULT_DESCENDING: CreatorSort[] = [
  "followers",
  "subscribers",
  "engagement",
  "views",
  "rate",
  "added",
  "updated",
]

export const CREATOR_PAGE_SIZES = [25, 50, 100] as const

export type CreatorFilters = {
  search?: string
  status?: string
  verification?: string
  creatorType?: string
  primaryCategory?: string
  secondaryCategory?: string
  niche?: string
  contentType?: string
  audienceGender?: string
  ageGroup?: string
  audienceCountry?: string
  audienceCity?: string
  audienceInterest?: string
  country?: string
  state?: string
  city?: string
  language?: string
  platform?: string
  followersMin?: number | null
  followersMax?: number | null
  subscribersMin?: number | null
  subscribersMax?: number | null
  engagementMin?: number | null
  engagementMax?: number | null
  viewsMin?: number | null
  viewsMax?: number | null
  rateMin?: number | null
  rateMax?: number | null
  turnaroundMax?: number | null
  brandDeals?: boolean
  affiliate?: boolean
  clipping?: boolean
  blacklisted?: boolean
}

export type CreatorQuery = CreatorFilters & {
  sort?: CreatorSort
  direction?: "asc" | "desc"
  page?: number
  pageSize?: number
}

export type CreatorFacets = {
  statuses: string[]
  verifications: string[]
  creatorTypes: string[]
  primaryCategories: string[]
  secondaryCategories: string[]
  niches: string[]
  contentTypes: string[]
  countries: string[]
  states: string[]
  cities: string[]
  languages: string[]
  audienceCountries: string[]
  audienceCities: string[]
  audienceInterests: string[]
  platforms: string[]
}
