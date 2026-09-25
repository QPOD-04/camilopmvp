"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { LockIcon, PlusIcon, TrashIcon } from "lucide-react"
import { saveCreatorProfileAction } from "@/lib/actions/admin-creators"
import type { CreatorProfileInput, PlatformInput } from "@/lib/db/admin-creator-edit"
import type { SupportedPlatform } from "@/lib/creators/import-schema"
import { Field, Notice, Panel, Section, Spinner } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

/**
 * The creator editor.
 *
 * Every optional field may be left blank. A blank field is submitted as null, never as the
 * "--" the read-only screens display, so the database keeps absence as absence.
 *
 * The creator's primary key and creator code are shown but not editable. They identify the
 * creator permanently across imports, campaigns and performance history; the database also
 * refuses a code change, and this form simply never offers the field.
 */

const PLATFORM_META: Record<SupportedPlatform, { label: string; countLabel: string; urlHint: string }> = {
  instagram: { label: "Instagram", countLabel: "Followers", urlHint: "https://instagram.com/handle" },
  youtube: { label: "YouTube", countLabel: "Subscribers", urlHint: "https://youtube.com/@handle" },
  tiktok: { label: "TikTok", countLabel: "Followers", urlHint: "https://tiktok.com/@handle" },
}

const ALL_PLATFORMS: SupportedPlatform[] = ["instagram", "youtube", "tiktok"]

export type CreatorEditValues = CreatorProfileInput & {
  id: string
  creatorCode: string
  status: string
  verificationStatus: string
}

/** Text state is kept as typed so a half-entered number is not thrown away mid-keystroke. */
type Draft = {
  basic: Record<string, string>
  languages: string
  content: Record<string, string>
  platforms: (PlatformInput & { key: string; countText: string; viewsText: string; likesText: string; erText: string })[]
  audience: Record<string, string>
  rates: Record<string, string>
  availability: { turnaround: string; brandDeals: string; affiliate: string; clipping: string }
  internal: Record<string, string>
}

function numberOrNull(value: string): number | null {
  const cleaned = value.replace(/[,%₹$\s]/g, "")
  if (cleaned === "") return null
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : null
}

function listValue(value: string): string[] {
  return value
    .split(/[|;,]/)
    .map((entry) => entry.trim())
    .filter(Boolean)
}

function textOf(value: number | null): string {
  return value == null ? "" : String(value)
}

function triState(value: boolean | null): string {
  return value == null ? "" : value ? "yes" : "no"
}

function fromTriState(value: string): boolean | null {
  if (value === "yes") return true
  if (value === "no") return false
  return null
}

function buildDraft(values: CreatorEditValues): Draft {
  return {
    basic: {
      name: values.basic.name,
      bio: values.basic.bio,
      gender: values.basic.gender ?? "",
      dateOfBirth: values.basic.dateOfBirth ?? "",
      email: values.basic.email ?? "",
      phone: values.basic.phone ?? "",
      city: values.basic.city,
      state: values.basic.state,
      country: values.basic.country,
    },
    languages: values.basic.languages.join(", "),
    content: {
      primaryCategory: values.content.primaryCategory,
      secondaryCategories: values.content.secondaryCategories.join(", "),
      niche: values.content.niche,
      contentTypes: values.content.contentTypes.join(", "),
      creatorType: values.content.creatorType,
    },
    platforms: values.platforms.map((entry, index) => ({
      ...entry,
      key: `${entry.platform}-${index}`,
      countText: textOf(entry.audienceCount),
      viewsText: textOf(entry.averageViews),
      likesText: textOf(entry.averageLikes),
      erText: textOf(entry.engagementRate),
    })),
    audience: {
      genderFemalePct: textOf(values.audience.genderFemalePct),
      genderMalePct: textOf(values.audience.genderMalePct),
      age13to17Pct: textOf(values.audience.age13to17Pct),
      age18to24Pct: textOf(values.audience.age18to24Pct),
      age25to34Pct: textOf(values.audience.age25to34Pct),
      age35to44Pct: textOf(values.audience.age35to44Pct),
      age45PlusPct: textOf(values.audience.age45PlusPct),
      topCities: values.audience.topCities.join(", "),
      topStates: values.audience.topStates.join(", "),
      topCountries: values.audience.topCountries.join(", "),
      languages: values.audience.languages.join(", "),
      interests: values.audience.interests.join(", "),
    },
    rates: {
      currency: values.rates.currency || "INR",
      reelRate: textOf(values.rates.reelRate),
      storyRate: textOf(values.rates.storyRate),
      postRate: textOf(values.rates.postRate),
      youtubeVideoRate: textOf(values.rates.youtubeVideoRate),
      youtubeShortRate: textOf(values.rates.youtubeShortRate),
      bundleRate: textOf(values.rates.bundleRate),
      affiliateCommissionPreference: values.rates.affiliateCommissionPreference ?? "",
    },
    availability: {
      turnaround: textOf(values.availability.turnaroundDays),
      brandDeals: triState(values.availability.availableForBrandDeals),
      affiliate: triState(values.availability.availableForAffiliate),
      clipping: triState(values.availability.availableForClipping),
    },
    internal: {
      source: values.internal.source ?? "",
      relationshipOwner: values.internal.relationshipOwner ?? "",
      internalNotes: values.internal.internalNotes,
      internalRating: textOf(values.internal.internalRating),
    },
  }
}

function toInput(draft: Draft): CreatorProfileInput {
  return {
    basic: {
      name: draft.basic.name,
      bio: draft.basic.bio,
      gender: draft.basic.gender || null,
      dateOfBirth: draft.basic.dateOfBirth || null,
      email: draft.basic.email || null,
      phone: draft.basic.phone || null,
      city: draft.basic.city,
      state: draft.basic.state,
      country: draft.basic.country,
      languages: listValue(draft.languages),
    },
    content: {
      primaryCategory: draft.content.primaryCategory,
      secondaryCategories: listValue(draft.content.secondaryCategories),
      niche: draft.content.niche,
      contentTypes: listValue(draft.content.contentTypes),
      creatorType: draft.content.creatorType,
    },
    platforms: draft.platforms.map((entry) => ({
      platform: entry.platform,
      channelName: entry.channelName,
      url: entry.url,
      audienceCount: numberOrNull(entry.countText),
      averageViews: numberOrNull(entry.viewsText),
      averageLikes: numberOrNull(entry.likesText),
      engagementRate: numberOrNull(entry.erText),
      isPrimary: entry.isPrimary,
    })),
    audience: {
      genderFemalePct: numberOrNull(draft.audience.genderFemalePct),
      genderMalePct: numberOrNull(draft.audience.genderMalePct),
      age13to17Pct: numberOrNull(draft.audience.age13to17Pct),
      age18to24Pct: numberOrNull(draft.audience.age18to24Pct),
      age25to34Pct: numberOrNull(draft.audience.age25to34Pct),
      age35to44Pct: numberOrNull(draft.audience.age35to44Pct),
      age45PlusPct: numberOrNull(draft.audience.age45PlusPct),
      topCities: listValue(draft.audience.topCities),
      topStates: listValue(draft.audience.topStates),
      topCountries: listValue(draft.audience.topCountries),
      languages: listValue(draft.audience.languages),
      interests: listValue(draft.audience.interests),
    },
    rates: {
      currency: draft.rates.currency || "INR",
      reelRate: numberOrNull(draft.rates.reelRate),
      storyRate: numberOrNull(draft.rates.storyRate),
      postRate: numberOrNull(draft.rates.postRate),
      youtubeVideoRate: numberOrNull(draft.rates.youtubeVideoRate),
      youtubeShortRate: numberOrNull(draft.rates.youtubeShortRate),
      bundleRate: numberOrNull(draft.rates.bundleRate),
      affiliateCommissionPreference: draft.rates.affiliateCommissionPreference || null,
    },
    availability: {
      turnaroundDays: numberOrNull(draft.availability.turnaround),
      availableForBrandDeals: fromTriState(draft.availability.brandDeals),
      availableForAffiliate: fromTriState(draft.availability.affiliate),
      availableForClipping: fromTriState(draft.availability.clipping),
    },
    internal: {
      source: draft.internal.source || null,
      relationshipOwner: draft.internal.relationshipOwner || null,
      internalNotes: draft.internal.internalNotes,
      internalRating: numberOrNull(draft.internal.internalRating),
    },
  }
}

export function CreatorEditForm({ values }: { values: CreatorEditValues }) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft>(() => buildDraft(values))
  const [error, setError] = useState("")
  const [pending, start] = useTransition()

  const patch = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }))
  const patchGroup = (key: "basic" | "content" | "audience" | "rates" | "internal", field: string, value: string) =>
    setDraft((current) => ({ ...current, [key]: { ...current[key], [field]: value } }))

  const unusedPlatforms = ALL_PLATFORMS.filter(
    (platform) => !draft.platforms.some((entry) => entry.platform === platform)
  )

  const addPlatform = (platform: SupportedPlatform) => {
    setDraft((current) => ({
      ...current,
      platforms: [
        ...current.platforms,
        {
          key: `${platform}-${current.platforms.length}-${Date.now()}`,
          platform,
          channelName: "",
          url: "",
          audienceCount: null,
          averageViews: null,
          averageLikes: null,
          engagementRate: null,
          isPrimary: current.platforms.length === 0,
          countText: "",
          viewsText: "",
          likesText: "",
          erText: "",
        },
      ],
    }))
  }

  const patchPlatform = (key: string, field: string, value: string | boolean) => {
    setDraft((current) => ({
      ...current,
      platforms: current.platforms.map((entry) =>
        entry.key === key
          ? { ...entry, [field]: value }
          : field === "isPrimary" && value === true
            ? { ...entry, isPrimary: false }
            : entry
      ),
    }))
  }

  const removePlatform = (key: string) => {
    setDraft((current) => {
      const next = current.platforms.filter((entry) => entry.key !== key)
      // Something has to be primary. If the primary channel was removed, the first remaining
      // channel takes over rather than leaving the creator with none.
      if (next.length && !next.some((entry) => entry.isPrimary)) next[0] = { ...next[0], isPrimary: true }
      return { ...current, platforms: next }
    })
  }

  return (
    <form
      className="grid grid-cols-1 gap-10"
      onSubmit={(event) => {
        event.preventDefault()
        setError("")
        start(async () => {
          const result = await saveCreatorProfileAction(values.id, toInput(draft))
          if (!result.ok) setError(result.error)
          else router.push(`/admin/creators/${values.creatorCode || values.id}`)
        })
      }}
    >
      <Panel tone="sunken">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-2">
            <LockIcon className="size-4 text-subtle" />
            <span className="text-[0.8125rem] font-medium">Identity cannot be changed</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-muted-foreground">
            <Badge variant="outline">
              <span className="font-mono">{values.creatorCode || "No code"}</span>
            </Badge>
            <span className="font-mono text-xs">{values.id}</span>
          </div>
        </div>
        <p className="mt-2.5 text-xs leading-5 text-muted-foreground">
          The creator code and record id follow this creator across imports, campaigns and performance history, so
          neither is editable. Status, verification, blacklist and archival are changed from the profile page.
        </p>
      </Panel>

      <Section title="Basic information" description="Leave anything unknown blank. Blank is stored as unavailable, not as a placeholder.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Full name">
            <Input value={draft.basic.name} onChange={(event) => patchGroup("basic", "name", event.target.value)} required />
          </Field>
          <Field label="Gender" optional>
            <Input value={draft.basic.gender} onChange={(event) => patchGroup("basic", "gender", event.target.value)} />
          </Field>
          <Field label="Email" hint="Internal only. Never returned to brand accounts." optional>
            <Input
              type="email"
              value={draft.basic.email}
              onChange={(event) => patchGroup("basic", "email", event.target.value)}
            />
          </Field>
          <Field label="Phone" hint="Internal only." optional>
            <Input value={draft.basic.phone} onChange={(event) => patchGroup("basic", "phone", event.target.value)} />
          </Field>
          <Field label="Date of birth" optional>
            <Input
              type="date"
              value={draft.basic.dateOfBirth}
              onChange={(event) => patchGroup("basic", "dateOfBirth", event.target.value)}
            />
          </Field>
          <Field label="Languages" hint="Separate with commas." optional>
            <Input value={draft.languages} onChange={(event) => patch("languages", event.target.value)} />
          </Field>
          <Field label="City" optional>
            <Input value={draft.basic.city} onChange={(event) => patchGroup("basic", "city", event.target.value)} />
          </Field>
          <Field label="State" optional>
            <Input value={draft.basic.state} onChange={(event) => patchGroup("basic", "state", event.target.value)} />
          </Field>
          <Field label="Country" optional>
            <Input value={draft.basic.country} onChange={(event) => patchGroup("basic", "country", event.target.value)} />
          </Field>
        </div>
        <Field label="Bio" optional>
          <Textarea rows={3} value={draft.basic.bio} onChange={(event) => patchGroup("basic", "bio", event.target.value)} />
        </Field>
      </Section>

      <Section
        title="Social platforms"
        description="A channel needs both a name and a URL to be saved. Add platforms as the creator grows; nothing here limits the set to one channel."
        actions={
          unusedPlatforms.length ? (
            <div className="flex flex-wrap gap-2">
              {unusedPlatforms.map((platform) => (
                <Button
                  key={platform}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addPlatform(platform)}
                  data-icon="inline-start"
                >
                  <PlusIcon />
                  {PLATFORM_META[platform].label}
                </Button>
              ))}
            </div>
          ) : null
        }
      >
        {draft.platforms.length ? (
          <div className="grid grid-cols-1 gap-4">
            {draft.platforms.map((entry) => (
              <Panel key={entry.key}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5 font-medium">
                    {PLATFORM_META[entry.platform].label}
                    {entry.isPrimary ? <Badge variant="outline">Primary</Badge> : null}
                  </span>
                  <div className="flex items-center gap-2">
                    {entry.isPrimary ? null : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => patchPlatform(entry.key, "isPrimary", true)}
                      >
                        Make primary
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => removePlatform(entry.key)}
                      aria-label={`Remove ${PLATFORM_META[entry.platform].label}`}
                    >
                      <TrashIcon />
                    </Button>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Channel name">
                    <Input
                      value={entry.channelName}
                      onChange={(event) => patchPlatform(entry.key, "channelName", event.target.value)}
                      placeholder="@handle"
                    />
                  </Field>
                  <Field label="URL">
                    <Input
                      value={entry.url}
                      onChange={(event) => patchPlatform(entry.key, "url", event.target.value)}
                      placeholder={PLATFORM_META[entry.platform].urlHint}
                    />
                  </Field>
                  <Field label={PLATFORM_META[entry.platform].countLabel} optional>
                    <Input
                      inputMode="numeric"
                      value={entry.countText}
                      onChange={(event) => patchPlatform(entry.key, "countText", event.target.value)}
                    />
                  </Field>
                  <Field label="Average views" optional>
                    <Input
                      inputMode="numeric"
                      value={entry.viewsText}
                      onChange={(event) => patchPlatform(entry.key, "viewsText", event.target.value)}
                    />
                  </Field>
                  <Field label="Average likes" optional>
                    <Input
                      inputMode="numeric"
                      value={entry.likesText}
                      onChange={(event) => patchPlatform(entry.key, "likesText", event.target.value)}
                    />
                  </Field>
                  <Field label="Engagement rate %" optional>
                    <Input
                      inputMode="decimal"
                      value={entry.erText}
                      onChange={(event) => patchPlatform(entry.key, "erText", event.target.value)}
                    />
                  </Field>
                </div>
              </Panel>
            ))}
          </div>
        ) : (
          <Notice tone="warning" title="No social channel recorded">
            A creator without a reachable channel cannot be matched to a campaign. Add at least one platform above.
          </Notice>
        )}
      </Section>

      <Section title="Content and category">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Primary category" optional>
            <Input
              value={draft.content.primaryCategory}
              onChange={(event) => patchGroup("content", "primaryCategory", event.target.value)}
            />
          </Field>
          <Field label="Niche" optional>
            <Input value={draft.content.niche} onChange={(event) => patchGroup("content", "niche", event.target.value)} />
          </Field>
          <Field label="Secondary categories" hint="Separate with commas." optional>
            <Input
              value={draft.content.secondaryCategories}
              onChange={(event) => patchGroup("content", "secondaryCategories", event.target.value)}
            />
          </Field>
          <Field label="Content types" hint="Reel, Short, Story, Static post." optional>
            <Input
              value={draft.content.contentTypes}
              onChange={(event) => patchGroup("content", "contentTypes", event.target.value)}
            />
          </Field>
          <Field label="Creator type" optional>
            <Input
              value={draft.content.creatorType}
              onChange={(event) => patchGroup("content", "creatorType", event.target.value)}
            />
          </Field>
        </div>
      </Section>

      <Section title="Audience" description="Percentages as supplied by the creator or their analytics export.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["genderFemalePct", "Female %"],
            ["genderMalePct", "Male %"],
            ["age13to17Pct", "Age 13-17 %"],
            ["age18to24Pct", "Age 18-24 %"],
            ["age25to34Pct", "Age 25-34 %"],
            ["age35to44Pct", "Age 35-44 %"],
            ["age45PlusPct", "Age 45+ %"],
          ].map(([field, label]) => (
            <Field key={field} label={label} optional>
              <Input
                inputMode="decimal"
                value={draft.audience[field]}
                onChange={(event) => patchGroup("audience", field, event.target.value)}
              />
            </Field>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {[
            ["topCities", "Top cities"],
            ["topStates", "Top states"],
            ["topCountries", "Top countries"],
            ["languages", "Audience languages"],
            ["interests", "Audience interests"],
          ].map(([field, label]) => (
            <Field key={field} label={label} hint="Separate with commas." optional>
              <Input
                value={draft.audience[field]}
                onChange={(event) => patchGroup("audience", field, event.target.value)}
              />
            </Field>
          ))}
        </div>
      </Section>

      <Section title="Commercials" description="Rates as quoted by the creator. Leave a format blank if they do not offer it.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Currency">
            <select
              className="field"
              value={draft.rates.currency}
              onChange={(event) => patchGroup("rates", "currency", event.target.value)}
            >
              <option value="INR">INR</option>
              <option value="USD">USD</option>
            </select>
          </Field>
          {[
            ["reelRate", "Reel rate"],
            ["storyRate", "Story rate"],
            ["postRate", "Static post rate"],
            ["youtubeVideoRate", "YouTube video rate"],
            ["youtubeShortRate", "YouTube short rate"],
            ["bundleRate", "Bundle rate"],
          ].map(([field, label]) => (
            <Field key={field} label={label} optional>
              <Input
                inputMode="numeric"
                value={draft.rates[field]}
                onChange={(event) => patchGroup("rates", field, event.target.value)}
              />
            </Field>
          ))}
        </div>
        <Field label="Affiliate commission preference" optional>
          <Input
            value={draft.rates.affiliateCommissionPreference}
            onChange={(event) => patchGroup("rates", "affiliateCommissionPreference", event.target.value)}
            placeholder="12% of net sales"
          />
        </Field>
      </Section>

      <Section title="Availability" description="Not answered is different from no. Leave a channel unset until the creator tells you.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Turnaround days" optional>
            <Input
              inputMode="numeric"
              value={draft.availability.turnaround}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  availability: { ...current.availability, turnaround: event.target.value },
                }))
              }
            />
          </Field>
          {(
            [
              ["brandDeals", "Brand deals"],
              ["affiliate", "Affiliate"],
              ["clipping", "Clipping"],
            ] as const
          ).map(([field, label]) => (
            <Field key={field} label={label} optional>
              <select
                className="field"
                value={draft.availability[field]}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    availability: { ...current.availability, [field]: event.target.value },
                  }))
                }
              >
                <option value="">Not answered</option>
                <option value="yes">Available</option>
                <option value="no">Not available</option>
              </select>
            </Field>
          ))}
        </div>
      </Section>

      <Section title="Internal" description="Visible to your team only. None of this is ever returned to a brand account.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Field label="Source" optional>
            <Input value={draft.internal.source} onChange={(event) => patchGroup("internal", "source", event.target.value)} />
          </Field>
          <Field label="Relationship owner" optional>
            <Input
              value={draft.internal.relationshipOwner}
              onChange={(event) => patchGroup("internal", "relationshipOwner", event.target.value)}
            />
          </Field>
          <Field label="Internal rating" hint="0 to 5." optional>
            <Input
              inputMode="decimal"
              value={draft.internal.internalRating}
              onChange={(event) => patchGroup("internal", "internalRating", event.target.value)}
            />
          </Field>
        </div>
        <Field label="Internal notes" optional>
          <Textarea
            rows={5}
            value={draft.internal.internalNotes}
            onChange={(event) => patchGroup("internal", "internalNotes", event.target.value)}
          />
        </Field>
      </Section>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="flex flex-wrap gap-2 border-t border-border pt-5">
        <Button type="submit" disabled={pending} data-icon={pending ? "inline-start" : undefined}>
          {pending ? <Spinner /> : null}
          {pending ? "Saving" : "Save creator"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(`/admin/creators/${values.creatorCode || values.id}`)}
        >
          Cancel
        </Button>
      </div>
    </form>
  )
}
