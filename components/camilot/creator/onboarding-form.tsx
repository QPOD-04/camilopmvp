"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { saveCreatorOnboardingAction } from "@/lib/actions/creator-onboarding"
import { creatorCompleteness } from "@/lib/creators/completeness"
import {
  AGE_GROUPS,
  AUDIENCE_GENDERS,
  CONTENT_CATEGORIES,
  CONTENT_TYPES,
  COUNTRIES,
  CREATOR_TYPES,
  LANGUAGES,
} from "@/lib/onboarding/options"
import type { CreatorOnboardingDraft } from "@/lib/onboarding/drafts"
import type { Platform } from "@/lib/domain/types"
import { Field, Notice } from "@/components/camilot/bits"
import { OnboardingActions, OnboardingProgress } from "@/components/camilot/onboarding-chrome"
import { Button } from "@/components/ui/button"

const STEPS = [
  { id: "basic", label: "Profile" },
  { id: "social", label: "Social" },
  { id: "audience", label: "Audience" },
  { id: "content", label: "Content" },
  { id: "rates", label: "Rates" },
  { id: "review", label: "Review" },
]

const PLATFORMS: { id: Platform; label: string }[] = [
  { id: "instagram", label: "Instagram" },
  { id: "youtube", label: "YouTube" },
  { id: "tiktok", label: "TikTok" },
]

function Chip({
  active,
  children,
  onClick,
}: {
  active: boolean
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
          : "rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:border-border-strong hover:text-foreground"
      }
    >
      {children}
    </button>
  )
}

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

export function CreatorOnboardingForm({
  initial,
  step,
  linkStatus,
}: {
  initial: CreatorOnboardingDraft
  step: number
  linkStatus: string
}) {
  const router = useRouter()
  const [draft, setDraft] = useState(initial)
  const [current, setCurrent] = useState(Math.min(Math.max(step, 1), STEPS.length))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  const completeness = creatorCompleteness(
    {
      creator: {
        name: draft.fullName,
        bio: draft.bio,
        gender: null,
        country: draft.country,
        state: draft.state,
        city: draft.city,
        languages: draft.languages,
        primaryCategory: draft.primaryCategory,
        secondaryCategories: draft.secondaryCategories,
        contentTypes: draft.contentTypes,
        niche: draft.niche,
        creatorType: draft.creatorType,
      },
      contact: { email: null, phone: null, dateOfBirth: null },
      platforms: draft.platforms.map(() => ({ followers: null, subscribers: null, engagementRate: null, averageViews: null })),
      audience: draft.audienceGeo || draft.ageGroups.length || draft.audienceGender ? { top_countries: draft.audienceGeo ? [draft.audienceGeo] : [] } : null,
      rates: draft.reelRate || draft.postRate || draft.youtubeVideoRate ? { reel_rate: draft.reelRate } : null,
      availability: {
        turnaround_days: draft.turnaroundDays,
        available_for_brand_deals: draft.brandDeals,
        available_for_affiliate: draft.affiliate,
        available_for_clipping: draft.clipping,
      },
      internal: null,
    },
    { includeInternal: false }
  )

  function update<K extends keyof CreatorOnboardingDraft>(key: K, value: CreatorOnboardingDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }))
  }

  function platformDraft(id: Platform) {
    return draft.platforms.find((entry) => entry.platform === id)
  }

  function setPlatform(id: Platform, patch: { handle?: string; url?: string; enabled?: boolean }) {
    setDraft((prev) => {
      const existing = prev.platforms.find((entry) => entry.platform === id)
      if (patch.enabled === false) return { ...prev, platforms: prev.platforms.filter((entry) => entry.platform !== id) }
      if (!existing && patch.enabled === true) {
        return { ...prev, platforms: [...prev.platforms, { platform: id, handle: "", url: "" }] }
      }
      if (!existing) return prev
      return {
        ...prev,
        platforms: prev.platforms.map((entry) => (entry.platform === id ? { ...entry, ...patch } : entry)),
      }
    })
  }

  async function persist(nextStep: number, complete = false) {
    setPending(true)
    setError("")
    const result = await saveCreatorOnboardingAction({ draft, step: nextStep, complete })
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return false
    }
    if (complete) {
      router.push("/creator/dashboard")
      router.refresh()
      return true
    }
    router.refresh()
    return true
  }

  return (
    <div className="grid grid-cols-1 gap-8">
      <OnboardingProgress steps={STEPS} current={current} />
      <p className="text-xs text-muted-foreground">Profile {completeness.percent}% complete</p>
      {linkStatus === "ambiguous" ? (
        <Notice tone="warning" title="Existing profiles need a review">
          More than one imported creator used this email. Camilot will not merge them. An admin will connect the
          correct record. Your answers are still saved.
        </Notice>
      ) : null}

      {current === 1 ? (
        <div className="grid grid-cols-1 gap-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Full name">
              <input className="field" value={draft.fullName} onChange={(event) => update("fullName", event.target.value)} autoComplete="name" />
            </Field>
            <Field label="Display name">
              <input className="field" value={draft.displayName} onChange={(event) => update("displayName", event.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <Field label="Country">
              <select className="field" value={draft.country} onChange={(event) => update("country", event.target.value)}>
                <option value="">Select</option>
                {COUNTRIES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="State">
              <input className="field" value={draft.state} onChange={(event) => update("state", event.target.value)} />
            </Field>
            <Field label="City">
              <input className="field" value={draft.city} onChange={(event) => update("city", event.target.value)} />
            </Field>
          </div>
          <Field label="Languages">
            <div className="flex flex-wrap gap-2">
              {LANGUAGES.map((item) => (
                <Chip key={item} active={draft.languages.includes(item)} onClick={() => update("languages", toggle(draft.languages, item))}>
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
          <Field label="Bio">
            <textarea className="field min-h-28" value={draft.bio} onChange={(event) => update("bio", event.target.value)} />
          </Field>
        </div>
      ) : null}

      {current === 2 ? (
        <div className="grid grid-cols-1 gap-5">
          <p className="text-sm text-muted-foreground">
            Add the platforms you actually use. At least one will be required later to become eligible for campaigns.
          </p>
          {PLATFORMS.map((platform) => {
            const active = Boolean(platformDraft(platform.id))
            const entry = platformDraft(platform.id)
            return (
              <div key={platform.id} className="rounded-xl border border-border p-4">
                <label className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{platform.label}</span>
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={active}
                    onChange={(event) => setPlatform(platform.id, { enabled: event.target.checked })}
                  />
                </label>
                {active ? (
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Handle">
                      <input
                        className="field"
                        value={entry?.handle ?? ""}
                        onChange={(event) => setPlatform(platform.id, { handle: event.target.value })}
                        placeholder="@name"
                      />
                    </Field>
                    <Field label="Profile URL" hint="Optional">
                      <input
                        className="field"
                        value={entry?.url ?? ""}
                        onChange={(event) => setPlatform(platform.id, { url: event.target.value })}
                      />
                    </Field>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}

      {current === 3 ? (
        <div className="grid grid-cols-1 gap-6">
          <Field label="Audience gender">
            <div className="flex flex-wrap gap-2">
              {AUDIENCE_GENDERS.map((item) => (
                <Chip key={item} active={draft.audienceGender === item} onClick={() => update("audienceGender", item)}>
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
          <Field label="Age groups">
            <div className="flex flex-wrap gap-2">
              {AGE_GROUPS.map((item) => (
                <Chip key={item} active={draft.ageGroups.includes(item)} onClick={() => update("ageGroups", toggle(draft.ageGroups, item))}>
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
          <Field label="Audience geography" hint="Countries or cities, comma separated">
            <input className="field" value={draft.audienceGeo} onChange={(event) => update("audienceGeo", event.target.value)} />
          </Field>
          <Field label="Audience languages">
            <div className="flex flex-wrap gap-2">
              {LANGUAGES.map((item) => (
                <Chip
                  key={item}
                  active={draft.audienceLanguages.includes(item)}
                  onClick={() => update("audienceLanguages", toggle(draft.audienceLanguages, item))}
                >
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
          <Field label="Interests" hint="Comma separated">
            <input className="field" value={draft.audienceInterests} onChange={(event) => update("audienceInterests", event.target.value)} />
          </Field>
        </div>
      ) : null}

      {current === 4 ? (
        <div className="grid grid-cols-1 gap-6">
          <Field label="Creator type">
            <div className="flex flex-wrap gap-2">
              {CREATOR_TYPES.map((item) => (
                <Chip key={item} active={draft.creatorType === item} onClick={() => update("creatorType", item)}>
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
          <Field label="Primary category">
            <div className="flex flex-wrap gap-2">
              {CONTENT_CATEGORIES.map((item) => (
                <Chip key={item} active={draft.primaryCategory === item} onClick={() => update("primaryCategory", item)}>
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
          <Field label="Secondary categories">
            <div className="flex flex-wrap gap-2">
              {CONTENT_CATEGORIES.map((item) => (
                <Chip
                  key={item}
                  active={draft.secondaryCategories.includes(item)}
                  onClick={() => update("secondaryCategories", toggle(draft.secondaryCategories, item))}
                >
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
          <Field label="Niche">
            <input className="field" value={draft.niche} onChange={(event) => update("niche", event.target.value)} />
          </Field>
          <Field label="Content types">
            <div className="flex flex-wrap gap-2">
              {CONTENT_TYPES.map((item) => (
                <Chip key={item} active={draft.contentTypes.includes(item)} onClick={() => update("contentTypes", toggle(draft.contentTypes, item))}>
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
        </div>
      ) : null}

      {current === 5 ? (
        <div className="grid grid-cols-1 gap-5">
          <p className="text-sm text-muted-foreground">Rates are optional. Leave a field blank if you do not have a number yet.</p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Reel rate">
              <input className="field" inputMode="decimal" value={draft.reelRate} onChange={(event) => update("reelRate", event.target.value)} />
            </Field>
            <Field label="Story rate">
              <input className="field" inputMode="decimal" value={draft.storyRate} onChange={(event) => update("storyRate", event.target.value)} />
            </Field>
            <Field label="Post rate">
              <input className="field" inputMode="decimal" value={draft.postRate} onChange={(event) => update("postRate", event.target.value)} />
            </Field>
            <Field label="YouTube video rate">
              <input className="field" inputMode="decimal" value={draft.youtubeVideoRate} onChange={(event) => update("youtubeVideoRate", event.target.value)} />
            </Field>
            <Field label="YouTube Short rate">
              <input className="field" inputMode="decimal" value={draft.youtubeShortRate} onChange={(event) => update("youtubeShortRate", event.target.value)} />
            </Field>
            <Field label="Turnaround (days)">
              <input className="field" inputMode="numeric" value={draft.turnaroundDays} onChange={(event) => update("turnaroundDays", event.target.value)} />
            </Field>
          </div>
          <Field label="Availability">
            <div className="flex flex-wrap gap-2">
              <Chip active={draft.brandDeals === true} onClick={() => update("brandDeals", draft.brandDeals === true ? null : true)}>
                Brand deals
              </Chip>
              <Chip active={draft.affiliate === true} onClick={() => update("affiliate", draft.affiliate === true ? null : true)}>
                Affiliate
              </Chip>
              <Chip active={draft.clipping === true} onClick={() => update("clipping", draft.clipping === true ? null : true)}>
                Clipping
              </Chip>
            </div>
          </Field>
        </div>
      ) : null}

      {current === 6 ? (
        <div className="grid grid-cols-1 gap-5">
          {!draft.fullName.trim() ? <Notice tone="warning">Your name is required to finish.</Notice> : null}
          {!draft.platforms.length ? (
            <Notice tone="info">No social accounts yet. You can finish now and add them before campaign activation.</Notice>
          ) : null}
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            {[
              ["Name", draft.fullName],
              ["Display name", draft.displayName],
              ["Location", [draft.city, draft.state, draft.country].filter(Boolean).join(", ")],
              ["Languages", draft.languages.join(", ")],
              ["Platforms", draft.platforms.map((entry) => entry.platform).join(", ")],
              ["Type", draft.creatorType],
              ["Category", draft.primaryCategory],
              ["Niche", draft.niche],
            ].map(([label, value]) => (
              <div key={label} className="border-b border-border pb-3">
                <dt className="eyebrow">{label}</dt>
                <dd className="mt-1">{value || "—"}</dd>
              </div>
            ))}
          </dl>
          <Button type="button" variant="ghost" onClick={() => setCurrent(1)}>
            Edit profile
          </Button>
        </div>
      ) : null}

      <OnboardingActions
        canBack={current > 1}
        pending={pending}
        error={error}
        nextLabel={current === 6 ? "Finish and open dashboard" : "Continue"}
        onBack={() => setCurrent((value) => value - 1)}
        onSave={() => void persist(current)}
        onNext={() => {
          if (current === 6) {
            void persist(6, true)
            return
          }
          void persist(current + 1).then((ok) => {
            if (ok) setCurrent((value) => value + 1)
          })
        }}
      />
    </div>
  )
}
