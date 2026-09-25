import { notFound } from "next/navigation"
import { ArrowLeftIcon } from "lucide-react"
import { requireAdmin } from "@/lib/auth"
import { adminCreatorDetail } from "@/lib/db/admin-creators"
import { PageHeader } from "@/components/camilot/bits"
import { CreatorEditForm, type CreatorEditValues } from "@/components/camilot/admin/creator-edit-form"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Edit creator" }

function number(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function text(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const trimmed = String(value).trim()
  return trimmed === "" ? null : trimmed
}

function list(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : []
}

function bool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null
}

export default async function EditCreatorPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin()
  if (!admin) return null

  const { id } = await params
  const detail = await adminCreatorDetail(id)
  if (!detail) notFound()

  const { creator, contact, audience, rates, availability, internal } = detail

  const values: CreatorEditValues = {
    id: creator.id,
    creatorCode: creator.creatorCode,
    status: creator.status,
    verificationStatus: creator.verificationStatus,
    basic: {
      name: creator.name,
      bio: creator.bio,
      gender: creator.gender,
      dateOfBirth: contact.dateOfBirth,
      email: contact.email,
      phone: contact.phone,
      city: creator.city,
      state: creator.state,
      country: creator.country,
      languages: creator.languages,
    },
    content: {
      primaryCategory: creator.primaryCategory,
      secondaryCategories: creator.secondaryCategories,
      niche: creator.niche,
      contentTypes: creator.contentTypes,
      creatorType: creator.creatorType,
    },
    // The form works with one audience count per channel, named by platform: a YouTube row
    // carries subscribers and the others carry followers.
    platforms: creator.platforms.map((platform) => ({
      platform: platform.platform,
      channelName: platform.channelName,
      url: platform.url,
      audienceCount: platform.platform === "youtube" ? platform.subscribers : platform.followers,
      averageViews: platform.averageViews,
      averageLikes: platform.averageLikes,
      engagementRate: platform.engagementRate,
      isPrimary: platform.isPrimary,
    })),
    audience: {
      genderFemalePct: number(audience?.gender_female_pct),
      genderMalePct: number(audience?.gender_male_pct),
      age13to17Pct: number(audience?.age_13_17_pct),
      age18to24Pct: number(audience?.age_18_24_pct),
      age25to34Pct: number(audience?.age_25_34_pct),
      age35to44Pct: number(audience?.age_35_44_pct),
      age45PlusPct: number(audience?.age_45_plus_pct),
      topCities: list(audience?.top_cities),
      topStates: list(audience?.top_states),
      topCountries: list(audience?.top_countries),
      languages: list(audience?.languages),
      interests: list(audience?.interests),
    },
    rates: {
      currency: String(rates?.currency ?? "INR"),
      reelRate: number(rates?.reel_rate),
      storyRate: number(rates?.story_rate),
      postRate: number(rates?.post_rate),
      youtubeVideoRate: number(rates?.youtube_video_rate),
      youtubeShortRate: number(rates?.youtube_short_rate),
      bundleRate: number(rates?.bundle_rate),
      affiliateCommissionPreference: text(rates?.affiliate_commission_preference),
    },
    availability: {
      turnaroundDays: number(availability?.turnaround_days),
      availableForBrandDeals: bool(availability?.available_for_brand_deals),
      availableForAffiliate: bool(availability?.available_for_affiliate),
      availableForClipping: bool(availability?.available_for_clipping),
    },
    internal: {
      source: text(internal?.source),
      relationshipOwner: text(internal?.relationship_owner),
      internalNotes: String(internal?.internal_notes ?? ""),
      internalRating: number(internal?.internal_rating),
    },
  }

  const profileHref = `/admin/creators/${creator.creatorCode || creator.id}`

  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-8">
      <div>
        <Button nativeButton={false} variant="ghost" size="sm" render={<a href={profileHref} />} data-icon="inline-start">
          <ArrowLeftIcon />
          Creator profile
        </Button>
      </div>
      <PageHeader
        eyebrow={creator.creatorCode || "Creator"}
        title={`Edit ${creator.name}`}
        description="Every field except the creator code and record id can be changed. Anything left blank is stored as unavailable rather than as a placeholder value."
      />
      <CreatorEditForm values={values} />
    </div>
  )
}
