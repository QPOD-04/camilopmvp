/**
 * Profile completeness for an admin creator record.
 *
 * A creator can be imported with a name and one channel, so most of the profile is expected
 * to be empty at first. Completeness exists to tell an operator what is still missing and in
 * which section, not to grade the creator.
 *
 * Only fields a human can actually supply are counted. Performance history is excluded: it
 * arrives from completed campaigns, so counting it would permanently cap a new creator.
 */

export type CompletenessInput = {
  creator: {
    name: string
    bio: string
    gender: string | null
    country: string
    state: string
    city: string
    languages: string[]
    primaryCategory: string
    secondaryCategories: string[]
    contentTypes: string[]
    niche: string
    creatorType: string
  }
  contact: { email: string | null; phone: string | null; dateOfBirth: string | null }
  platforms: { followers: number | null; subscribers: number | null; engagementRate: number | null; averageViews: number | null }[]
  audience: Record<string, unknown> | null
  rates: Record<string, unknown> | null
  availability: Record<string, unknown> | null
  internal: Record<string, unknown> | null
}

export type CompletenessSection = {
  id: string
  label: string
  filled: number
  total: number
  missing: string[]
}

export type Completeness = {
  percent: number
  filled: number
  total: number
  sections: CompletenessSection[]
}

function has(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === "string") return value.trim() !== ""
  if (typeof value === "number") return Number.isFinite(value)
  return true
}

export function creatorCompleteness(
  input: CompletenessInput,
  options?: { includeInternal?: boolean }
): Completeness {
  const { creator, contact, platforms, audience, rates, availability, internal } = input
  const includeInternal = options?.includeInternal !== false

  const definition: { id: string; label: string; fields: [string, unknown][] }[] = [
    {
      id: "basic",
      label: "Basic information",
      fields: [
        ["Name", creator.name],
        ["Bio", creator.bio],
        ["Gender", creator.gender],
        ["Date of birth", contact.dateOfBirth],
        ["City", creator.city],
        ["State", creator.state],
        ["Country", creator.country],
        ["Languages", creator.languages],
      ],
    },
    {
      id: "contact",
      label: "Contact",
      fields: [
        ["Email", contact.email],
        ["Phone", contact.phone],
      ],
    },
    {
      id: "platforms",
      label: "Social platforms",
      fields: [
        ["At least one channel", platforms.length ? "yes" : ""],
        ["Follower or subscriber count", platforms.some((entry) => has(entry.followers) || has(entry.subscribers)) ? "yes" : ""],
        ["Engagement rate", platforms.some((entry) => has(entry.engagementRate)) ? "yes" : ""],
        ["Average views", platforms.some((entry) => has(entry.averageViews)) ? "yes" : ""],
      ],
    },
    {
      id: "content",
      label: "Content and category",
      fields: [
        ["Primary category", creator.primaryCategory],
        ["Secondary categories", creator.secondaryCategories],
        ["Niche", creator.niche],
        ["Content types", creator.contentTypes],
        ["Creator type", creator.creatorType],
      ],
    },
    {
      id: "audience",
      label: "Audience",
      fields: [
        ["Gender split", audience ? (has(audience.gender_female_pct) || has(audience.gender_male_pct) ? "yes" : "") : ""],
        [
          "Age split",
          audience &&
          [audience.age_13_17_pct, audience.age_18_24_pct, audience.age_25_34_pct, audience.age_35_44_pct, audience.age_45_plus_pct].some(
            has
          )
            ? "yes"
            : "",
        ],
        ["Top countries", audience?.top_countries],
        ["Top cities", audience?.top_cities],
        ["Audience interests", audience?.interests],
      ],
    },
    {
      id: "rates",
      label: "Commercials",
      fields: [
        [
          "At least one rate",
          rates &&
          [rates.reel_rate, rates.story_rate, rates.post_rate, rates.youtube_video_rate, rates.youtube_short_rate, rates.bundle_rate].some(
            has
          )
            ? "yes"
            : "",
        ],
        ["Affiliate commission preference", rates?.affiliate_commission_preference],
      ],
    },
    {
      id: "availability",
      label: "Availability",
      fields: [
        ["Turnaround days", availability?.turnaround_days],
        ["Brand deals", availability?.available_for_brand_deals],
        ["Affiliate", availability?.available_for_affiliate],
        ["Clipping", availability?.available_for_clipping],
      ],
    },
    {
      id: "internal",
      label: "Internal",
      fields: [
        ["Source", internal?.source],
        ["Relationship owner", internal?.relationship_owner],
      ],
    },
  ]

  const sections = definition
    .filter((section) => includeInternal || section.id !== "internal")
    .map((section) => {
    const missing = section.fields.filter(([, value]) => !has(value)).map(([label]) => label)
    return {
      id: section.id,
      label: section.label,
      filled: section.fields.length - missing.length,
      total: section.fields.length,
      missing,
    }
  })

  const filled = sections.reduce((sum, section) => sum + section.filled, 0)
  const total = sections.reduce((sum, section) => sum + section.total, 0)
  return { percent: total ? Math.round((filled / total) * 100) : 0, filled, total, sections }
}
