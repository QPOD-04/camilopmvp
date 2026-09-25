/**
 * Writes for the admin creator record.
 *
 * Three rules shape everything here.
 *
 * 1. The primary key and the creator code are never accepted from a caller. Both identify the
 *    creator permanently; the database also refuses a code change with a trigger, and this
 *    layer simply never offers the field.
 *
 * 2. A cleared optional field becomes NULL on a nullable column and the empty string on a
 *    NOT NULL column. The "--" an operator sees is a display decision made in the UI and is
 *    never written to the database.
 *
 * 3. Removing a creator is archiving. Performance history and deliverables are keyed to the
 *    creator and survive archival, so a creator going inactive never erases what they did.
 *
 * Every write goes through the request-scoped Supabase client, so row level security applies
 * with the operator's own identity and the admin-only tables stay admin-only.
 */

import type { SupabaseClient } from "@supabase/supabase-js"
import { createSupabaseServer } from "@/lib/supabase/server"
import { tierForFollowers } from "@/lib/domain/constants"
import { normaliseHandle } from "@/lib/creators/import-parse"
import { SUPPORTED_PLATFORMS, type SupportedPlatform } from "@/lib/creators/import-schema"

async function client(): Promise<SupabaseClient> {
  const supabase = await createSupabaseServer()
  if (!supabase) throw new Error("Supabase is not available.")
  return supabase
}

export const CREATOR_STATUSES = ["active", "archived"] as const
export const VERIFICATION_STATUSES = ["unverified", "pending", "verified", "rejected"] as const

export type CreatorStatusValue = (typeof CREATOR_STATUSES)[number]
export type VerificationStatusValue = (typeof VERIFICATION_STATUSES)[number]

export type PlatformInput = {
  platform: SupportedPlatform
  channelName: string
  url: string
  /** Followers for Instagram and TikTok, subscribers for YouTube. One number, named by platform. */
  audienceCount: number | null
  averageViews: number | null
  averageLikes: number | null
  engagementRate: number | null
  isPrimary: boolean
}

export type CreatorProfileInput = {
  basic: {
    name: string
    bio: string
    gender: string | null
    dateOfBirth: string | null
    email: string | null
    phone: string | null
    city: string
    state: string
    country: string
    languages: string[]
  }
  content: {
    primaryCategory: string
    secondaryCategories: string[]
    niche: string
    contentTypes: string[]
    creatorType: string
  }
  platforms: PlatformInput[]
  audience: {
    genderFemalePct: number | null
    genderMalePct: number | null
    age13to17Pct: number | null
    age18to24Pct: number | null
    age25to34Pct: number | null
    age35to44Pct: number | null
    age45PlusPct: number | null
    topCities: string[]
    topStates: string[]
    topCountries: string[]
    languages: string[]
    interests: string[]
  }
  rates: {
    currency: string
    reelRate: number | null
    storyRate: number | null
    postRate: number | null
    youtubeVideoRate: number | null
    youtubeShortRate: number | null
    bundleRate: number | null
    affiliateCommissionPreference: string | null
  }
  availability: {
    turnaroundDays: number | null
    availableForBrandDeals: boolean | null
    availableForAffiliate: boolean | null
    availableForClipping: boolean | null
  }
  internal: {
    source: string | null
    relationshipOwner: string | null
    internalNotes: string
    internalRating: number | null
  }
}

export type Actor = { id: string; name: string }

/** Optional text: absent becomes NULL, never the display marker. */
function optionalText(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim()
  if (trimmed === "" || trimmed === "--") return null
  return trimmed
}

/** Text on a NOT NULL column: absent becomes the empty string, which the UI renders as "--". */
function requiredText(value: string | null | undefined): string {
  const trimmed = (value ?? "").trim()
  return trimmed === "--" ? "" : trimmed
}

function list(values: string[] | null | undefined): string[] {
  return [...new Set((values ?? []).map((value) => value.trim()).filter((value) => value !== "" && value !== "--"))]
}

export async function logAdminEvent(
  supabase: SupabaseClient,
  actor: Actor,
  action: string,
  targetId: string,
  detail: Record<string, unknown> = {},
  targetType = "creator"
) {
  await supabase.from("admin_events").insert({
    actor_id: actor.id,
    actor_name: actor.name,
    action,
    target_type: targetType,
    target_id: targetId,
    detail,
  })
}

async function requireCreator(supabase: SupabaseClient, creatorId: string) {
  const { data, error } = await supabase
    .from("creators")
    .select("id, creator_code, name, status, verification_status, handle, platform")
    .eq("id", creatorId)
    .maybeSingle()
  if (error) throw new Error(`creators: ${error.message}`)
  if (!data) throw new Error("That creator no longer exists.")
  return data as Record<string, unknown>
}

function pickPrimary(platforms: PlatformInput[]): PlatformInput | null {
  if (!platforms.length) return null
  const flagged = platforms.find((entry) => entry.isPrimary)
  if (flagged) return flagged
  const withCount = platforms.filter((entry) => entry.audienceCount != null)
  if (withCount.length) {
    return withCount.reduce((best, entry) => ((entry.audienceCount ?? 0) > (best.audienceCount ?? 0) ? entry : best))
  }
  for (const platform of SUPPORTED_PLATFORMS) {
    const found = platforms.find((entry) => entry.platform === platform)
    if (found) return found
  }
  return platforms[0]
}

/**
 * Saves every editable section of a creator profile.
 *
 * Platforms are reconciled rather than merged: a platform the operator removed is deleted, so
 * the profile matches what was submitted. The legacy creators.handle and creators.platform
 * columns are kept aligned with the primary platform because brand discovery and the
 * unique (handle, platform) constraint still depend on them.
 */
export async function saveCreatorProfile(creatorId: string, input: CreatorProfileInput, actor: Actor) {
  const supabase = await client()
  const existing = await requireCreator(supabase, creatorId)

  const name = requiredText(input.basic.name)
  if (!name) throw new Error("A creator needs a name.")

  const platforms = input.platforms.filter(
    (entry) => requiredText(entry.channelName) !== "" && requiredText(entry.url) !== ""
  )
  const incomplete = input.platforms.length - platforms.length
  if (incomplete > 0 && !platforms.length) {
    throw new Error("A social platform needs both a channel name and a URL.")
  }

  const primary = pickPrimary(platforms)
  const audienceCounts = platforms
    .map((entry) => entry.audienceCount)
    .filter((value): value is number => value != null)
  const largestAudience = audienceCounts.length ? Math.max(...audienceCounts) : null

  const now = new Date().toISOString()

  const creatorPatch: Record<string, unknown> = {
    name,
    bio: requiredText(input.basic.bio),
    gender: optionalText(input.basic.gender),
    city: requiredText(input.basic.city),
    state: requiredText(input.basic.state),
    country: requiredText(input.basic.country),
    languages: list(input.basic.languages),
    primary_category: requiredText(input.content.primaryCategory),
    secondary_categories: list(input.content.secondaryCategories),
    niche: requiredText(input.content.niche) || requiredText(input.content.primaryCategory),
    sub_niches: list(input.content.secondaryCategories),
    content_types: list(input.content.contentTypes),
    content_formats: list(input.content.contentTypes),
    creator_type: requiredText(input.content.creatorType),
    // Tier is a follower band. It stays empty while no count is known rather than being guessed.
    tier: largestAudience != null ? tierForFollowers(largestAudience) : "",
    updated_at: now,
  }
  if (primary) {
    creatorPatch.handle = normaliseHandle(primary.channelName)
    creatorPatch.platform = primary.platform
  }

  const { error: creatorError } = await supabase.from("creators").update(creatorPatch).eq("id", creatorId)
  if (creatorError) {
    if (/creators_handle_platform_key/.test(creatorError.message)) {
      throw new Error("Another creator already holds that channel on that platform.")
    }
    throw new Error(`creators: ${creatorError.message}`)
  }

  // Platforms: upsert what was submitted, delete what was not.
  if (platforms.length) {
    const rows = platforms.map((entry) => {
      const isYouTube = entry.platform === "youtube"
      return {
        creator_id: creatorId,
        platform: entry.platform,
        channel_name: requiredText(entry.channelName),
        url: requiredText(entry.url),
        followers: isYouTube ? null : entry.audienceCount,
        subscribers: isYouTube ? entry.audienceCount : null,
        average_views: entry.averageViews,
        average_likes: entry.averageLikes,
        engagement_rate: entry.engagementRate,
        is_primary: entry.platform === primary?.platform,
        updated_at: now,
      }
    })
    const { error } = await supabase.from("creator_platforms").upsert(rows, { onConflict: "creator_id,platform" })
    if (error) throw new Error(`creator_platforms: ${error.message}`)
  }
  const keep = platforms.map((entry) => entry.platform)
  const remove = SUPPORTED_PLATFORMS.filter((platform) => !keep.includes(platform))
  if (remove.length) {
    const { error } = await supabase
      .from("creator_platforms")
      .delete()
      .eq("creator_id", creatorId)
      .in("platform", remove)
    if (error) throw new Error(`creator_platforms delete: ${error.message}`)
  }

  const email = optionalText(input.basic.email)
  const phone = optionalText(input.basic.phone)
  const dateOfBirth = optionalText(input.basic.dateOfBirth)
  const { error: contactError } = await supabase.from("creator_contacts").upsert(
    { creator_id: creatorId, email, phone, date_of_birth: dateOfBirth, updated_at: now },
    { onConflict: "creator_id" }
  )
  if (contactError) throw new Error(`creator_contacts: ${contactError.message}`)

  const { error: audienceError } = await supabase.from("creator_audience").upsert(
    {
      creator_id: creatorId,
      gender_female_pct: input.audience.genderFemalePct,
      gender_male_pct: input.audience.genderMalePct,
      age_13_17_pct: input.audience.age13to17Pct,
      age_18_24_pct: input.audience.age18to24Pct,
      age_25_34_pct: input.audience.age25to34Pct,
      age_35_44_pct: input.audience.age35to44Pct,
      age_45_plus_pct: input.audience.age45PlusPct,
      top_cities: list(input.audience.topCities),
      top_states: list(input.audience.topStates),
      top_countries: list(input.audience.topCountries),
      languages: list(input.audience.languages),
      interests: list(input.audience.interests),
      updated_at: now,
    },
    { onConflict: "creator_id" }
  )
  if (audienceError) throw new Error(`creator_audience: ${audienceError.message}`)

  const { error: ratesError } = await supabase.from("creator_rates").upsert(
    {
      creator_id: creatorId,
      currency: requiredText(input.rates.currency) || "INR",
      reel_rate: input.rates.reelRate,
      story_rate: input.rates.storyRate,
      post_rate: input.rates.postRate,
      youtube_video_rate: input.rates.youtubeVideoRate,
      youtube_short_rate: input.rates.youtubeShortRate,
      bundle_rate: input.rates.bundleRate,
      affiliate_commission_preference: optionalText(input.rates.affiliateCommissionPreference),
      updated_at: now,
    },
    { onConflict: "creator_id" }
  )
  if (ratesError) throw new Error(`creator_rates: ${ratesError.message}`)

  const { error: availabilityError } = await supabase.from("creator_availability").upsert(
    {
      creator_id: creatorId,
      turnaround_days: input.availability.turnaroundDays,
      available_for_brand_deals: input.availability.availableForBrandDeals,
      available_for_affiliate: input.availability.availableForAffiliate,
      available_for_clipping: input.availability.availableForClipping,
      updated_at: now,
    },
    { onConflict: "creator_id" }
  )
  if (availabilityError) throw new Error(`creator_availability: ${availabilityError.message}`)

  // Blacklist state is changed by its own action, so it is not part of this patch and a
  // profile save can never clear it by omission.
  const { error: internalError } = await supabase.from("creator_internal").upsert(
    {
      creator_id: creatorId,
      source: optionalText(input.internal.source),
      relationship_owner: optionalText(input.internal.relationshipOwner),
      internal_notes: requiredText(input.internal.internalNotes),
      internal_rating: input.internal.internalRating,
      updated_at: now,
    },
    { onConflict: "creator_id" }
  )
  if (internalError) throw new Error(`creator_internal: ${internalError.message}`)

  // creator_metrics is what brand discovery and matching read. It is written only when an
  // audience count exists, so an un-enriched creator stays out of discovery rather than
  // entering it with an invented follower band.
  if (largestAudience != null) {
    const { error } = await supabase.from("creator_metrics").upsert(
      {
        creator_id: creatorId,
        followers: largestAudience,
        average_views: primary?.averageViews ?? 0,
        engagement_rate: primary?.engagementRate ?? 0,
        audience_age: dominantAgeLabel(input.audience) ?? "",
        audience_age_mix: ageMix(input.audience),
        audience_gender: genderMix(input.audience),
        audience_geography: list(input.audience.topCountries).map((country) => ({ country, percent: 0 })),
        average_video_duration_sec: 0,
        estimated_rate_min: input.rates.reelRate,
        estimated_rate_max: input.rates.bundleRate ?? input.rates.reelRate,
        rate_currency: input.rates.reelRate != null ? requiredText(input.rates.currency) || "INR" : null,
      },
      { onConflict: "creator_id" }
    )
    if (error) throw new Error(`creator_metrics: ${error.message}`)
  }

  await logAdminEvent(supabase, actor, "creator_profile_updated", creatorId, {
    creatorCode: existing.creator_code,
    platforms: keep,
    droppedIncompletePlatforms: incomplete,
  })

  return { creatorCode: String(existing.creator_code ?? ""), incompletePlatforms: incomplete }
}

function dominantAgeLabel(audience: CreatorProfileInput["audience"]): string | null {
  const buckets: [string, number | null][] = [
    ["13-17", audience.age13to17Pct],
    ["18-24", audience.age18to24Pct],
    ["25-34", audience.age25to34Pct],
    ["35-44", audience.age35to44Pct],
    ["45+", audience.age45PlusPct],
  ]
  const present = buckets.filter((entry): entry is [string, number] => entry[1] != null)
  if (!present.length) return null
  return present.reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0]
}

function ageMix(audience: CreatorProfileInput["audience"]): Record<string, number> {
  const mix: Record<string, number> = {}
  const buckets: [string, number | null][] = [
    ["13-17", audience.age13to17Pct],
    ["18-24", audience.age18to24Pct],
    ["25-34", audience.age25to34Pct],
    ["35-44", audience.age35to44Pct],
    ["45+", audience.age45PlusPct],
  ]
  for (const [label, value] of buckets) if (value != null) mix[label] = value
  return mix
}

function genderMix(audience: CreatorProfileInput["audience"]): Record<string, number> {
  const mix: Record<string, number> = {}
  if (audience.genderFemalePct != null) mix.female = audience.genderFemalePct
  if (audience.genderMalePct != null) mix.male = audience.genderMalePct
  return mix
}

/**
 * Archives a creator.
 *
 * Nothing is deleted. The creator leaves brand discovery because creatorCatalog() excludes
 * archived records, while performance history, deliverables and campaign links stay exactly
 * where they were.
 */
export async function archiveCreator(creatorId: string, actor: Actor, reason?: string) {
  const supabase = await client()
  const existing = await requireCreator(supabase, creatorId)
  if (existing.status === "archived") return { alreadyArchived: true }

  const { error } = await supabase
    .from("creators")
    .update({ status: "archived", archived_at: new Date().toISOString(), archived_by: actor.id, updated_at: new Date().toISOString() })
    .eq("id", creatorId)
  if (error) throw new Error(`creators: ${error.message}`)

  await logAdminEvent(supabase, actor, "creator_archived", creatorId, {
    creatorCode: existing.creator_code,
    reason: optionalText(reason),
  })
  return { alreadyArchived: false }
}

export async function restoreCreator(creatorId: string, actor: Actor) {
  const supabase = await client()
  const existing = await requireCreator(supabase, creatorId)
  const { error } = await supabase
    .from("creators")
    .update({ status: "active", archived_at: null, archived_by: null, updated_at: new Date().toISOString() })
    .eq("id", creatorId)
  if (error) throw new Error(`creators: ${error.message}`)
  await logAdminEvent(supabase, actor, "creator_restored", creatorId, { creatorCode: existing.creator_code })
}

export async function setCreatorStatus(creatorId: string, status: CreatorStatusValue, actor: Actor) {
  if (status === "archived") return archiveCreator(creatorId, actor)
  await restoreCreator(creatorId, actor)
  return { alreadyArchived: false }
}

export async function setVerificationStatus(creatorId: string, status: VerificationStatusValue, actor: Actor) {
  if (!VERIFICATION_STATUSES.includes(status)) throw new Error("That verification status is not recognised.")
  const supabase = await client()
  const existing = await requireCreator(supabase, creatorId)
  const { error } = await supabase
    .from("creators")
    .update({ verification_status: status, updated_at: new Date().toISOString() })
    .eq("id", creatorId)
  if (error) throw new Error(`creators: ${error.message}`)
  await logAdminEvent(supabase, actor, "creator_verification_changed", creatorId, {
    creatorCode: existing.creator_code,
    from: existing.verification_status,
    to: status,
  })
}

export async function setBlacklist(
  creatorId: string,
  blacklisted: boolean,
  reason: string | null,
  actor: Actor
) {
  const supabase = await client()
  const existing = await requireCreator(supabase, creatorId)
  const { error } = await supabase.from("creator_internal").upsert(
    {
      creator_id: creatorId,
      blacklisted,
      blacklist_reason: blacklisted ? optionalText(reason) : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "creator_id" }
  )
  if (error) throw new Error(`creator_internal: ${error.message}`)
  await logAdminEvent(supabase, actor, blacklisted ? "creator_blacklisted" : "creator_unblacklisted", creatorId, {
    creatorCode: existing.creator_code,
    reason: optionalText(reason),
  })
}

export async function saveInternalNotes(creatorId: string, notes: string, actor: Actor) {
  const supabase = await client()
  const existing = await requireCreator(supabase, creatorId)
  const { error } = await supabase.from("creator_internal").upsert(
    { creator_id: creatorId, internal_notes: requiredText(notes), updated_at: new Date().toISOString() },
    { onConflict: "creator_id" }
  )
  if (error) throw new Error(`creator_internal: ${error.message}`)
  await logAdminEvent(supabase, actor, "creator_notes_updated", creatorId, {
    creatorCode: existing.creator_code,
    length: requiredText(notes).length,
  })
}
