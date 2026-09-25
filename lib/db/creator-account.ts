import "server-only"

import { creatorCompleteness, type Completeness } from "@/lib/creators/completeness"
import { performanceRecord, summarisePerformance, type CreatorPerformanceSummary } from "@/lib/creators/performance"
import { EMPTY_CREATOR_DRAFT, parseCreatorDraft, type CreatorOnboardingDraft } from "@/lib/onboarding/drafts"
import { createSupabaseServer } from "@/lib/supabase/server"
import type { Platform } from "@/lib/domain/types"

export type CreatorLink = { creatorId: string | null; status: "linked" | "created" | "ambiguous" | "pending" }

export type CreatorPlatformRow = {
  platform: Platform
  handle: string
  url: string
  followers: number | null
  subscribers: number | null
}

function numOrNull(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : null
}

function slugHandle(value: string, fallback: string) {
  const cleaned = value
    .trim()
    .replace(/^@/, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return cleaned || fallback
}

function ageToColumns(groups: string[]) {
  return {
    age_13_17_pct: groups.includes("13–17") ? 1 : null,
    age_18_24_pct: groups.includes("18–24") ? 1 : null,
    age_25_34_pct: groups.includes("25–34") ? 1 : null,
    age_35_44_pct: groups.includes("35–44") ? 1 : null,
    age_45_plus_pct: groups.includes("45+") ? 1 : null,
  }
}

export async function linkCreatorAccount(): Promise<CreatorLink> {
  const supabase = await createSupabaseServer()
  if (!supabase) throw new Error("Supabase is not configured.")
  const result = await supabase.rpc("link_or_create_creator")
  if (result.error) throw new Error("Could not connect this account to a creator profile.")
  const payload = (result.data ?? {}) as { creator_id?: string | null; status?: string }
  const status =
    payload.status === "ambiguous" || payload.status === "linked" || payload.status === "created"
      ? payload.status
      : payload.creator_id
        ? "linked"
        : "pending"
  return { creatorId: payload.creator_id ?? null, status }
}

export async function creatorWorkspace(userId: string) {
  const supabase = await createSupabaseServer()
  if (!supabase) throw new Error("Supabase is not configured.")
  const userResult = await supabase.from("users").select("*").eq("id", userId).maybeSingle()
  if (userResult.error) throw new Error("Could not load the account.")
  const draft = parseCreatorDraft((userResult.data as { onboarding_draft?: unknown } | null)?.onboarding_draft)
  const linkStatus = (userResult.data as { creator_link_status?: string | null } | null)?.creator_link_status
  const linked = await supabase.from("creators").select("*").eq("account_user_id", userId).maybeSingle()
  const creatorId = linked.data ? String((linked.data as { id: string }).id) : null

  let platforms: CreatorPlatformRow[] = []
  let audience: Record<string, unknown> | null = null
  let rates: Record<string, unknown> | null = null
  let availability: Record<string, unknown> | null = null
  let performance: CreatorPerformanceSummary | null = null

  if (creatorId) {
    const [platformResult, audienceResult, ratesResult, availabilityResult, performanceResult] = await Promise.all([
      supabase.from("creator_platforms").select("*").eq("creator_id", creatorId),
      supabase.from("creator_audience").select("*").eq("creator_id", creatorId).maybeSingle(),
      supabase.from("creator_rates").select("*").eq("creator_id", creatorId).maybeSingle(),
      supabase.from("creator_availability").select("*").eq("creator_id", creatorId).maybeSingle(),
      supabase.from("creator_performance").select("*").eq("creator_id", creatorId),
    ])
    platforms = (platformResult.data ?? []).map((row) => {
      const item = row as Record<string, unknown>
      return {
        platform: item.platform as Platform,
        handle: String(item.channel_name ?? ""),
        url: String(item.url ?? ""),
        followers: item.followers == null ? null : Number(item.followers),
        subscribers: item.subscribers == null ? null : Number(item.subscribers),
      }
    })
    audience = (audienceResult.data as Record<string, unknown> | null) ?? null
    rates = (ratesResult.data as Record<string, unknown> | null) ?? null
    availability = (availabilityResult.data as Record<string, unknown> | null) ?? null
    performance = performanceResult.data?.length
      ? summarisePerformance((performanceResult.data as Record<string, unknown>[]).map((row) => performanceRecord(row)))
      : null
  }

  const creatorRow = linked.data as Record<string, unknown> | null
  const merged: CreatorOnboardingDraft = {
    ...EMPTY_CREATOR_DRAFT,
    ...draft,
    ...(creatorRow
      ? {
          fullName: String(creatorRow.name ?? draft.fullName),
          displayName: String(creatorRow.handle ?? "").startsWith("pending-")
            ? draft.displayName
            : String(creatorRow.handle ?? draft.displayName),
          country: String(creatorRow.country ?? draft.country),
          state: String(creatorRow.state ?? draft.state),
          city: String(creatorRow.city ?? draft.city),
          languages: Array.isArray(creatorRow.languages) ? (creatorRow.languages as string[]) : draft.languages,
          bio: String(creatorRow.bio ?? draft.bio),
          creatorType: String(creatorRow.creator_type ?? draft.creatorType),
          primaryCategory: String(creatorRow.primary_category ?? draft.primaryCategory),
          secondaryCategories: Array.isArray(creatorRow.secondary_categories)
            ? (creatorRow.secondary_categories as string[])
            : draft.secondaryCategories,
          niche: String(creatorRow.niche ?? draft.niche),
          contentTypes: Array.isArray(creatorRow.content_types) ? (creatorRow.content_types as string[]) : draft.contentTypes,
        }
      : {}),
    platforms: platforms.length
      ? platforms.map((row) => ({ platform: row.platform, handle: row.handle, url: row.url }))
      : draft.platforms,
  }

  const completeness: Completeness = creatorCompleteness(
    {
      creator: {
        name: merged.fullName,
        bio: merged.bio,
        gender: null,
        country: merged.country,
        state: merged.state,
        city: merged.city,
        languages: merged.languages,
        primaryCategory: merged.primaryCategory,
        secondaryCategories: merged.secondaryCategories,
        contentTypes: merged.contentTypes,
        niche: merged.niche,
        creatorType: merged.creatorType,
      },
      contact: { email: (userResult.data as { email?: string } | null)?.email ?? null, phone: null, dateOfBirth: null },
      platforms: platforms.map((row) => ({
        followers: row.followers,
        subscribers: row.subscribers,
        engagementRate: null,
        averageViews: null,
      })),
      audience,
      rates,
      availability,
      internal: null,
    },
    { includeInternal: false }
  )

  return {
    creatorId,
    linkStatus: (linkStatus as CreatorLink["status"] | null) ?? (creatorId ? "linked" : "pending"),
    draft: merged,
    platforms,
    availability,
    completeness,
    performance,
  }
}

export async function saveCreatorOnboarding(
  userId: string,
  draft: CreatorOnboardingDraft,
  input: { step: number; complete: boolean }
) {
  const supabase = await createSupabaseServer()
  if (!supabase) throw new Error("Supabase is not configured.")
  const link = await linkCreatorAccount()

  if (link.creatorId) {
    const primary = draft.platforms[0]
    const handle = slugHandle(primary?.handle || draft.displayName || draft.fullName, `pending-${userId.slice(0, 8)}`)
    const platform = primary?.platform ?? "instagram"
    const profilePayload = {
      name: draft.fullName.trim() || undefined,
      platform,
      country: draft.country.trim(),
      state: draft.state.trim(),
      city: draft.city.trim(),
      languages: draft.languages,
      bio: draft.bio.trim(),
      creator_type: draft.creatorType.trim(),
      primary_category: draft.primaryCategory.trim(),
      secondary_categories: draft.secondaryCategories,
      niche: draft.niche.trim(),
      content_types: draft.contentTypes,
      updated_at: new Date().toISOString(),
    }
    const updated = await supabase.from("creators").update({ ...profilePayload, handle }).eq("id", link.creatorId)
    if (updated.error) {
      const retry = await supabase.from("creators").update(profilePayload).eq("id", link.creatorId)
      if (retry.error) throw new Error("Could not save the creator profile.")
    }

    if (draft.platforms.length) {
      const rows = draft.platforms.map((entry, index) => ({
        creator_id: link.creatorId,
        platform: entry.platform,
        channel_name: slugHandle(entry.handle || draft.displayName, handle),
        url:
          entry.url.trim() ||
          (entry.platform === "instagram"
            ? `https://instagram.com/${slugHandle(entry.handle, handle)}`
            : entry.platform === "youtube"
              ? `https://youtube.com/@${slugHandle(entry.handle, handle)}`
              : `https://tiktok.com/@${slugHandle(entry.handle, handle)}`),
        is_primary: index === 0,
        updated_at: new Date().toISOString(),
      }))
      const platforms = await supabase.from("creator_platforms").upsert(rows, { onConflict: "creator_id,platform" })
      if (platforms.error) throw new Error("Could not save social accounts.")
    }

    const audience = await supabase.from("creator_audience").upsert({
      creator_id: link.creatorId,
      top_countries: draft.audienceGeo
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      languages: draft.audienceLanguages,
      interests: draft.audienceInterests
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      ...ageToColumns(draft.ageGroups),
      gender_female_pct: draft.audienceGender === "Mostly women" ? 70 : draft.audienceGender === "Balanced" ? 50 : null,
      gender_male_pct: draft.audienceGender === "Mostly men" ? 70 : draft.audienceGender === "Balanced" ? 50 : null,
      updated_at: new Date().toISOString(),
    })
    if (audience.error) throw new Error("Could not save audience details.")

    const rates = await supabase.from("creator_rates").upsert({
      creator_id: link.creatorId,
      currency: draft.currency || "INR",
      reel_rate: numOrNull(draft.reelRate),
      story_rate: numOrNull(draft.storyRate),
      post_rate: numOrNull(draft.postRate),
      youtube_video_rate: numOrNull(draft.youtubeVideoRate),
      youtube_short_rate: numOrNull(draft.youtubeShortRate),
      updated_at: new Date().toISOString(),
    })
    if (rates.error) throw new Error("Could not save rates.")

    const availability = await supabase.from("creator_availability").upsert({
      creator_id: link.creatorId,
      turnaround_days: numOrNull(draft.turnaroundDays),
      available_for_brand_deals: draft.brandDeals,
      available_for_affiliate: draft.affiliate,
      available_for_clipping: draft.clipping,
      updated_at: new Date().toISOString(),
    })
    if (availability.error) throw new Error("Could not save availability.")
  }

  const userUpdate = await supabase
    .from("users")
    .update({
      name: draft.fullName.trim() || undefined,
      onboarding_draft: draft,
      onboarding_step: input.step,
      onboarding_status: input.complete ? "completed" : "in_progress",
      creator_link_status: link.status,
    })
    .eq("id", userId)
  if (userUpdate.error) throw new Error("Could not save onboarding progress.")
  return link
}
