"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { saveBrandOnboardingAction } from "@/lib/actions/brand-onboarding"
import { brandCompleteness } from "@/lib/brand/completeness"
import {
  CAMPAIGN_TYPES,
  COMPANY_SIZES,
  COUNTRIES,
  INDUSTRIES,
  MARKETING_OBJECTIVES,
} from "@/lib/onboarding/options"
import type { BrandOnboardingDraft } from "@/lib/onboarding/drafts"
import { Field, Notice } from "@/components/camilot/bits"
import { OnboardingActions, OnboardingProgress } from "@/components/camilot/onboarding-chrome"
import { Button } from "@/components/ui/button"

const STEPS = [
  { id: "account", label: "Account" },
  { id: "company", label: "Company" },
  { id: "marketing", label: "Objectives" },
  { id: "audience", label: "Audience" },
  { id: "review", label: "Review" },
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

export function BrandOnboardingForm({ initial, step }: { initial: BrandOnboardingDraft; step: number }) {
  const router = useRouter()
  const [draft, setDraft] = useState(initial)
  const [current, setCurrent] = useState(Math.min(Math.max(step, 1), STEPS.length))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const completeness = brandCompleteness(draft)

  function update<K extends keyof BrandOnboardingDraft>(key: K, value: BrandOnboardingDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }))
  }

  async function persist(nextStep: number, complete = false) {
    setPending(true)
    setError("")
    const result = await saveBrandOnboardingAction({ draft, step: nextStep, complete })
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return false
    }
    if (complete) {
      router.push("/brand/dashboard")
      router.refresh()
      return true
    }
    router.refresh()
    return true
  }

  return (
    <div className="grid grid-cols-1 gap-8">
      <OnboardingProgress steps={STEPS} current={current} />
      <p className="text-xs text-muted-foreground">Brand profile {completeness.percent}% complete</p>

      {current === 1 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Contact name">
            <input className="field" value={draft.contactName} onChange={(event) => update("contactName", event.target.value)} autoComplete="name" />
          </Field>
          <Field label="Role / title">
            <input className="field" value={draft.contactRole} onChange={(event) => update("contactRole", event.target.value)} />
          </Field>
          <Field label="Phone" hint="Optional">
            <input className="field" value={draft.phone} onChange={(event) => update("phone", event.target.value)} autoComplete="tel" />
          </Field>
        </div>
      ) : null}

      {current === 2 ? (
        <div className="grid grid-cols-1 gap-5">
          <Field label="Company / brand name">
            <input className="field" value={draft.companyName} onChange={(event) => update("companyName", event.target.value)} required />
          </Field>
          <Field label="Website" hint="Optional">
            <input className="field" value={draft.website} onChange={(event) => update("website", event.target.value)} placeholder="https://" />
          </Field>
          <Field label="Industry">
            <div className="flex flex-wrap gap-2">
              {INDUSTRIES.map((item) => (
                <Chip key={item} active={draft.industry === item} onClick={() => update("industry", item)}>
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
          <Field label="Company size">
            <div className="flex flex-wrap gap-2">
              {COMPANY_SIZES.map((item) => (
                <Chip key={item} active={draft.companySize === item} onClick={() => update("companySize", item)}>
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Country">
              <select className="field" value={draft.country} onChange={(event) => update("country", event.target.value)}>
                <option value="">Select</option>
                {COUNTRIES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="City">
              <input className="field" value={draft.city} onChange={(event) => update("city", event.target.value)} />
            </Field>
          </div>
          <Field label="Brand description" hint="Optional">
            <textarea className="field min-h-28" value={draft.description} onChange={(event) => update("description", event.target.value)} />
          </Field>
        </div>
      ) : null}

      {current === 3 ? (
        <div className="grid grid-cols-1 gap-6">
          <Field label="Primary marketing objective">
            <div className="flex flex-wrap gap-2">
              {MARKETING_OBJECTIVES.map((item) => (
                <Chip key={item} active={draft.primaryObjective === item} onClick={() => update("primaryObjective", item)}>
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
          <Field label="Primary products / services">
            <textarea className="field min-h-24" value={draft.productsServices} onChange={(event) => update("productsServices", event.target.value)} />
          </Field>
          <Field label="Preferred campaign types">
            <div className="flex flex-wrap gap-2">
              {CAMPAIGN_TYPES.map((item) => (
                <Chip
                  key={item}
                  active={draft.campaignTypes.includes(item)}
                  onClick={() =>
                    update(
                      "campaignTypes",
                      draft.campaignTypes.includes(item)
                        ? draft.campaignTypes.filter((entry) => entry !== item)
                        : [...draft.campaignTypes, item]
                    )
                  }
                >
                  {item}
                </Chip>
              ))}
            </div>
          </Field>
        </div>
      ) : null}

      {current === 4 ? (
        <Field label="Target audience" hint="Who should creators reach? Keep it short.">
          <textarea className="field min-h-32" value={draft.targetAudience} onChange={(event) => update("targetAudience", event.target.value)} />
        </Field>
      ) : null}

      {current === 5 ? (
        <div className="grid grid-cols-1 gap-5">
          {!draft.companyName.trim() ? <Notice tone="warning">A company name is required to finish.</Notice> : null}
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            {[
              ["Company", draft.companyName],
              ["Website", draft.website],
              ["Industry", draft.industry],
              ["Size", draft.companySize],
              ["Location", [draft.city, draft.country].filter(Boolean).join(", ")],
              ["Contact", [draft.contactName, draft.contactRole].filter(Boolean).join(" · ")],
              ["Objective", draft.primaryObjective],
              ["Campaign types", draft.campaignTypes.join(", ")],
              ["Audience", draft.targetAudience],
            ].map(([label, value]) => (
              <div key={label} className="border-b border-border pb-3">
                <dt className="eyebrow">{label}</dt>
                <dd className="mt-1 text-foreground">{value || "—"}</dd>
              </div>
            ))}
          </dl>
          <Button type="button" variant="ghost" onClick={() => setCurrent(2)}>
            Edit company details
          </Button>
        </div>
      ) : null}

      <OnboardingActions
        canBack={current > 1}
        pending={pending}
        error={error}
        nextLabel={current === 5 ? "Finish and open dashboard" : "Continue"}
        onBack={() => setCurrent((value) => value - 1)}
        onSave={() => void persist(current)}
        onNext={() => {
          if (current === 5) {
            void persist(5, true)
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
