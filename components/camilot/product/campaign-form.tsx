"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { createProductCampaignAction, saveCampaignDraftAction, generateStrategyAction } from "@/lib/actions/product"
import { emptyDraft } from "@/lib/product/reasons"
import { COUNTRIES, GOALS, INTERESTS } from "@/lib/domain/constants"
import { CONTENT_TYPES } from "@/lib/onboarding/options"
import { Chips, Field, Notice, SingleChips, Spinner } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

const PLATFORMS = ["instagram", "youtube", "tiktok"]
const TYPES = [
  { id: "influencer", label: "Influencer Marketing", hint: "Brief, content, approvals, publish" },
  { id: "affiliate", label: "Affiliate Marketing", hint: "CPA / CPI / CPS for digital, apps, SaaS" },
  { id: "clipping", label: "Clipping", hint: "Source footage, clippers, payouts" },
]

type Draft = ReturnType<typeof emptyDraft>

export function CampaignCreateForm({ campaignId, initial }: { campaignId?: string; initial?: Partial<Draft> }) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft>({ ...emptyDraft(), ...initial })
  const [error, setError] = useState("")
  const [pending, start] = useTransition()

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  function payload() {
    const data = new FormData()
    data.set("productType", draft.productType)
    data.set("name", draft.name)
    data.set("objective", draft.objective)
    data.set("productService", draft.productService)
    data.set("description", draft.description)
    data.set("targetAudience", draft.targetAudience)
    data.set("geography", draft.geography)
    draft.platforms.forEach((item) => data.append("platforms", item))
    draft.categories.forEach((item) => data.append("categories", item))
    draft.niches.forEach((item) => data.append("niches", item))
    draft.contentTypes.forEach((item) => data.append("contentTypes", item))
    data.set("durationWeeks", String(draft.durationWeeks))
    data.set("budget", String(draft.budget || ""))
    data.set("currency", draft.currency)
    if (draft.creatorCount) data.set("creatorCount", String(draft.creatorCount))
    data.set("deliverables", draft.deliverables)
    if (draft.followerMin != null) data.set("followerMin", String(draft.followerMin))
    if (draft.followerMax != null) data.set("followerMax", String(draft.followerMax))
    if (draft.engagementMin != null) data.set("engagementMin", String(draft.engagementMin))
    if (draft.engagementMax != null) data.set("engagementMax", String(draft.engagementMax))
    data.set("launchDate", draft.launchDate)
    data.set("additionalRequirements", draft.additionalRequirements)
    data.set("applicationDeadline", draft.applicationDeadline)
    data.set("compensationModel", draft.compensationModel)
    if (draft.compensationAmount != null) data.set("compensationAmount", String(draft.compensationAmount))
    return data
  }

  return (
    <div className="grid gap-8">
      <SingleChips options={TYPES} value={draft.productType} onChange={(value) => set("productType", value as Draft["productType"])} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Campaign name">
          <Input value={draft.name} onChange={(event) => set("name", event.target.value)} placeholder="India founder launch" />
        </Field>
        <Field label="Objective">
          <select
            className="h-10 rounded-lg border border-border bg-surface px-3 text-sm"
            value={draft.objective}
            onChange={(event) => set("objective", event.target.value)}
          >
            <option value="">Strategy can infer this</option>
            {GOALS.map((goal) => (
              <option key={goal.id} value={goal.id}>
                {goal.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Product or service" optional>
          <Input value={draft.productService} onChange={(event) => set("productService", event.target.value)} />
        </Field>
        <Field label="Geography" optional>
          <select
            className="h-10 rounded-lg border border-border bg-surface px-3 text-sm"
            value={draft.geography}
            onChange={(event) => set("geography", event.target.value)}
          >
            <option value="">Any</option>
            {COUNTRIES.map((country) => (
              <option key={country} value={country}>
                {country}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Campaign description" optional hint="What you want to achieve. The strategy should not just repeat this.">
        <Textarea rows={4} value={draft.description} onChange={(event) => set("description", event.target.value)} />
      </Field>
      <Field label="Target audience" optional>
        <Textarea rows={3} value={draft.targetAudience} onChange={(event) => set("targetAudience", event.target.value)} />
      </Field>

      <Field label="Preferred platforms" optional>
        <Chips options={PLATFORMS} value={draft.platforms} onChange={(value) => set("platforms", value)} />
      </Field>
      <Field label="Creator categories" optional>
        <Chips options={[...INTERESTS]} value={draft.categories} onChange={(value) => set("categories", value)} />
      </Field>
      <Field label="Desired content types" optional>
        <Chips options={[...CONTENT_TYPES]} value={draft.contentTypes} onChange={(value) => set("contentTypes", value)} />
      </Field>
      <Field label="Niches" optional hint="Comma separated if you already know them.">
        <Input
          value={draft.niches.join(", ")}
          onChange={(event) =>
            set(
              "niches",
              event.target.value
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean)
            )
          }
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Duration (weeks)" optional>
          <Input type="number" min={1} value={draft.durationWeeks} onChange={(event) => set("durationWeeks", Number(event.target.value) || 4)} />
        </Field>
        <Field label="Budget" optional>
          <Input type="number" min={0} value={draft.budget || ""} onChange={(event) => set("budget", Number(event.target.value) || 0)} />
        </Field>
        <Field label="Currency">
          <select
            className="h-10 rounded-lg border border-border bg-surface px-3 text-sm"
            value={draft.currency}
            onChange={(event) => set("currency", event.target.value === "USD" ? "USD" : "INR")}
          >
            <option value="INR">INR</option>
            <option value="USD">USD</option>
          </select>
        </Field>
        <Field label="Number of creators" optional>
          <Input type="number" min={1} value={draft.creatorCount ?? ""} onChange={(event) => set("creatorCount", event.target.value ? Number(event.target.value) : null)} />
        </Field>
        <Field label="Follower min" optional>
          <Input type="number" value={draft.followerMin ?? ""} onChange={(event) => set("followerMin", event.target.value ? Number(event.target.value) : null)} />
        </Field>
        <Field label="Follower max" optional>
          <Input type="number" value={draft.followerMax ?? ""} onChange={(event) => set("followerMax", event.target.value ? Number(event.target.value) : null)} />
        </Field>
        <Field label="Engagement min %" optional>
          <Input type="number" step="0.1" value={draft.engagementMin ?? ""} onChange={(event) => set("engagementMin", event.target.value ? Number(event.target.value) : null)} />
        </Field>
        <Field label="Launch date" optional>
          <Input type="date" value={draft.launchDate} onChange={(event) => set("launchDate", event.target.value)} />
        </Field>
        <Field label="Application deadline" optional>
          <Input type="date" value={draft.applicationDeadline} onChange={(event) => set("applicationDeadline", event.target.value)} />
        </Field>
      </div>

      <Field label="Deliverables" optional>
        <Textarea rows={3} value={draft.deliverables} onChange={(event) => set("deliverables", event.target.value)} />
      </Field>
      <Field label="Additional requirements" optional>
        <Textarea rows={3} value={draft.additionalRequirements} onChange={(event) => set("additionalRequirements", event.target.value)} />
      </Field>

      {draft.productType === "affiliate" ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Compensation model">
            <select
              className="h-10 rounded-lg border border-border bg-surface px-3 text-sm"
              value={draft.compensationModel}
              onChange={(event) => set("compensationModel", event.target.value)}
            >
              <option value="cpa">CPA — cost per registration</option>
              <option value="cpi">CPI — cost per install</option>
              <option value="cps">CPS — cost per sale (percent)</option>
            </select>
          </Field>
          <Field label={draft.compensationModel === "cps" ? "Commission percent" : "Commission amount"} optional>
            <Input
              type="number"
              value={draft.compensationAmount ?? ""}
              onChange={(event) => set("compensationAmount", event.target.value ? Number(event.target.value) : null)}
            />
          </Field>
        </div>
      ) : (
        <Field label="Compensation model" optional>
          <select
            className="h-10 rounded-lg border border-border bg-surface px-3 text-sm"
            value={draft.compensationModel}
            onChange={(event) => set("compensationModel", event.target.value)}
          >
            <option value="flat">Flat fee</option>
            <option value="product">Product only</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </Field>
      )}

      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError("")
              const result = campaignId
                ? await saveCampaignDraftAction(campaignId, payload())
                : await createProductCampaignAction(payload())
              if (!result.ok) {
                setError(result.error)
                return
              }
              router.push(`/brand/campaigns/${"id" in result && result.id ? result.id : campaignId}`)
            })
          }
        >
          {pending ? <Spinner /> : null}
          Save draft
        </Button>
        {campaignId ? (
          <Button
            type="button"
            variant="brand"
            disabled={pending}
            onClick={() =>
              start(async () => {
                setError("")
                const saved = await saveCampaignDraftAction(campaignId, payload())
                if (!saved.ok) {
                  setError(saved.error)
                  return
                }
                const generated = await generateStrategyAction(campaignId)
                if (!generated.ok) {
                  setError(generated.error)
                  return
                }
                router.push(`/brand/campaigns/${campaignId}`)
              })
            }
          >
            Generate strategy
          </Button>
        ) : null}
      </div>
    </div>
  )
}
