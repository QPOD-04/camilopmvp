"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { generateStrategyAction, saveCampaignAction } from "@/lib/actions/campaigns"
import {
  AGE_RANGES,
  AUDIENCE_TYPES,
  COUNTRIES,
  GENDERS,
  GOALS,
  INTERESTS,
  LANGUAGES,
} from "@/lib/domain/constants"
import type { Audience, Brand, Campaign, CampaignTiming, Currency } from "@/lib/domain/types"
import { Chips, Notice, SingleChips } from "@/components/cadence/bits"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

const STEPS = ["Goal", "Audience", "Budget", "Timing"]

export function CampaignWizard({ campaign, brand }: { campaign: Campaign; brand: Brand }) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [name, setName] = useState(campaign.name)
  const [primaryGoal, setPrimaryGoal] = useState(campaign.primaryGoal)
  const [secondaryGoals, setSecondaryGoals] = useState(campaign.secondaryGoals)
  const [successDefinition, setSuccessDefinition] = useState(campaign.successDefinition)
  const [audience, setAudience] = useState<Audience>(campaign.audience)
  const [currency, setCurrency] = useState<Currency>(campaign.currency)
  const [budget, setBudget] = useState(campaign.budget ? String(campaign.budget) : "")
  const [countMode, setCountMode] = useState(campaign.creatorCountMode)
  const [count, setCount] = useState(campaign.requestedCreatorCount ? String(campaign.requestedCreatorCount) : "")
  const [timing, setTiming] = useState<CampaignTiming>(campaign.timing)
  const [moreAudience, setMoreAudience] = useState(Boolean(audience.city || audience.notes || audience.interests.length))
  const [error, setError] = useState("")
  const [pending, start] = useTransition()

  function patch() {
    return {
      name,
      primaryGoal,
      secondaryGoals: secondaryGoals.filter((goal) => goal !== primaryGoal),
      successDefinition,
      audience,
      currency,
      budget: Number(budget) || 0,
      creatorCountMode: countMode,
      requestedCreatorCount: countMode === "specified" ? Number(count) || null : null,
      timing,
    }
  }

  function saveAnd(next: () => void) {
    setError("")
    start(async () => {
      const result = await saveCampaignAction(campaign.id, patch())
      if (!result.ok) {
        setError(result.error)
        return
      }
      next()
    })
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div>
        <p className="text-sm text-muted-foreground">Campaign for {brand.profile.brandName || brand.profile.product || "your brand"}</p>
        <input value={name} onChange={(event) => setName(event.target.value)} className="field mt-3 font-heading text-2xl" aria-label="Campaign name" />
      </div>
      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((label, index) => (
          <li key={label} className="grid gap-1">
            <span className={`h-1 rounded-full ${index <= step ? "bg-primary" : "bg-muted"}`} />
            <span className="text-xs text-muted-foreground">{label}</span>
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <section className="grid gap-4">
          <div>
            <h2 className="text-3xl">What should this campaign do?</h2>
            <p className="mt-2 text-sm text-muted-foreground">Pick one primary goal. Secondary goals are optional.</p>
          </div>
          <SingleChips options={GOALS} value={primaryGoal} onChange={setPrimaryGoal} />
          <div>
            <Label>Secondary goals</Label>
            <div className="mt-2">
              <Chips
                options={GOALS.filter((goal) => goal.id !== primaryGoal).map((goal) => goal.label)}
                value={secondaryGoals.map((id) => GOALS.find((goal) => goal.id === id)?.label ?? id)}
                onChange={(labels) =>
                  setSecondaryGoals(
                    labels.map((label) => GOALS.find((goal) => goal.label === label)?.id ?? label).filter((id) => id !== primaryGoal)
                  )
                }
              />
            </div>
          </div>
          <label className="grid gap-2">
            <Label>What does success look like?</Label>
            <Textarea value={successDefinition} onChange={(event) => setSuccessDefinition(event.target.value)} placeholder="Example: 30 usable videos and a clear read on which hook people finish." />
          </label>
        </section>
      ) : null}

      {step === 1 ? (
        <section className="grid gap-4">
          <h2 className="text-3xl">Who is this for?</h2>
          <label className="grid gap-2">
            <Label>Country</Label>
            <select className="field" value={audience.country} onChange={(event) => setAudience({ ...audience, country: event.target.value })}>
              <option value="">Select a market</option>
              {COUNTRIES.map((country) => (
                <option key={country}>{country}</option>
              ))}
            </select>
          </label>
          <div>
            <Label>Age range</Label>
            <div className="mt-2">
              <Chips options={AGE_RANGES} value={audience.ageRanges} onChange={(ageRanges) => setAudience({ ...audience, ageRanges })} />
            </div>
          </div>
          <div>
            <Label>Gender</Label>
            <div className="mt-2">
              <Chips
                options={GENDERS}
                value={audience.gender ? [audience.gender] : []}
                onChange={(values) => setAudience({ ...audience, gender: values.at(-1) ?? "" })}
              />
            </div>
          </div>
          <button type="button" className="w-fit text-sm underline" onClick={() => setMoreAudience((value) => !value)}>
            {moreAudience ? "Hide extra audience detail" : "Add city, language, interests"}
          </button>
          {moreAudience ? (
            <div className="grid gap-4 rounded-2xl border border-border bg-card p-4">
              <label className="grid gap-2">
                <Label>City or region</Label>
                <input className="field" value={audience.city} onChange={(event) => setAudience({ ...audience, city: event.target.value })} />
              </label>
              <label className="grid gap-2">
                <Label>Language</Label>
                <select className="field" value={audience.language} onChange={(event) => setAudience({ ...audience, language: event.target.value })}>
                  <option value="">No preference</option>
                  {LANGUAGES.map((language) => (
                    <option key={language}>{language}</option>
                  ))}
                </select>
              </label>
              <div>
                <Label>Interests</Label>
                <div className="mt-2">
                  <Chips options={INTERESTS} value={audience.interests} onChange={(interests) => setAudience({ ...audience, interests })} />
                </div>
              </div>
              <div>
                <Label>Audience type</Label>
                <div className="mt-2">
                  <Chips options={AUDIENCE_TYPES} value={audience.audienceType} onChange={(audienceType) => setAudience({ ...audience, audienceType })} />
                </div>
              </div>
              <div>
                <Label>B2B or B2C</Label>
                <div className="mt-2">
                  <Chips
                    options={["B2C", "B2B", "Both"]}
                    value={audience.businessModel ? [audience.businessModel] : []}
                    onChange={(values) =>
                      setAudience({ ...audience, businessModel: (values.at(-1) as Audience["businessModel"]) ?? "" })
                    }
                  />
                </div>
              </div>
              <label className="grid gap-2">
                <Label>Anything else</Label>
                <Textarea value={audience.notes} onChange={(event) => setAudience({ ...audience, notes: event.target.value })} />
              </label>
            </div>
          ) : null}
        </section>
      ) : null}

      {step === 2 ? (
        <section className="grid gap-4">
          <h2 className="text-3xl">Budget</h2>
          <div className="flex gap-2">
            {(["INR", "USD"] as Currency[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setCurrency(option)}
                className={`rounded-full border px-4 py-2 text-sm ${currency === option ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
              >
                {option}
              </button>
            ))}
          </div>
          <label className="grid gap-2">
            <Label>Total campaign budget</Label>
            <input className="field" inputMode="decimal" value={budget} onChange={(event) => setBudget(event.target.value)} placeholder={currency === "INR" ? "500000" : "8000"} />
          </label>
          <div>
            <Label>Do you already know how many creators you want?</Label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <button type="button" className={`rounded-2xl border p-4 text-left ${countMode === "specified" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`} onClick={() => setCountMode("specified")}>
                Yes, I have a number
              </button>
              <button type="button" className={`rounded-2xl border p-4 text-left ${countMode === "recommend" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`} onClick={() => setCountMode("recommend")}>
                No, recommend the number
              </button>
            </div>
          </div>
          {countMode === "specified" ? (
            <label className="grid gap-2">
              <Label>Creator count</Label>
              <input className="field" inputMode="numeric" value={count} onChange={(event) => setCount(event.target.value)} />
              <span className="text-xs text-muted-foreground">This is a constraint. If it fights the budget, the strategy will say so.</span>
            </label>
          ) : (
            <p className="text-sm text-muted-foreground">Cadence will size the roster from the budget and the goal, then explain the mix.</p>
          )}
        </section>
      ) : null}

      {step === 3 ? (
        <section className="grid gap-4">
          <h2 className="text-3xl">Timing</h2>
          <p className="text-sm text-muted-foreground">
            Target: first campaign video live within 7 days of creator shortlist approval, subject to brand and creator dependencies.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2">
              <Label>Desired start</Label>
              <input type="date" className="field" value={timing.startDate} onChange={(event) => setTiming({ ...timing, startDate: event.target.value })} />
            </label>
            <label className="grid gap-2">
              <Label>Product launch date</Label>
              <input type="date" className="field" value={timing.launchDate} onChange={(event) => setTiming({ ...timing, launchDate: event.target.value })} />
            </label>
            <label className="grid gap-2">
              <Label>Duration</Label>
              <select className="field" value={timing.durationWeeks} onChange={(event) => setTiming({ ...timing, durationWeeks: Number(event.target.value) })}>
                {[2, 4, 6, 8, 12].map((weeks) => (
                  <option key={weeks} value={weeks}>{weeks} weeks</option>
                ))}
              </select>
            </label>
            <label className="grid gap-2">
              <Label>Desired first post</Label>
              <input type="date" className="field" value={timing.desiredFirstPost} onChange={(event) => setTiming({ ...timing, desiredFirstPost: event.target.value })} />
            </label>
          </div>
          <label className="grid gap-2">
            <Label>Important dates</Label>
            <Textarea value={timing.importantDates} onChange={(event) => setTiming({ ...timing, importantDates: event.target.value })} placeholder="A sale, a launch event, a retail date." />
          </label>
          <ol className="grid gap-2 text-sm">
            {["Shortlist approval", "Outreach", "Negotiation", "Briefing", "Content creation", "Approval", "First post"].map((item, index) => (
              <li key={item} className="flex gap-3 rounded-xl bg-card px-3 py-2">
                <span className="text-muted-foreground">0{index + 1}</span>
                {item}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        {step > 0 ? (
          <Button type="button" variant="outline" className="h-10 px-4" onClick={() => setStep((value) => value - 1)}>
            Back
          </Button>
        ) : null}
        {step < 3 ? (
          <Button type="button" className="h-10 px-4" disabled={pending} onClick={() => saveAnd(() => setStep((value) => value + 1))}>
            {pending ? "Saving…" : "Continue"}
          </Button>
        ) : (
          <Button
            type="button"
            className="h-10 px-4"
            disabled={pending}
            onClick={() => {
              setError("")
              start(async () => {
                const saved = await saveCampaignAction(campaign.id, patch())
                if (!saved.ok) {
                  setError(saved.error)
                  return
                }
                const result = await generateStrategyAction(campaign.id)
                if (!result.ok) {
                  setError(result.error)
                  return
                }
                router.push(`/campaigns/${campaign.id}/strategy`)
                router.refresh()
              })
            }}
          >
            {pending ? "Writing the strategy…" : "Generate strategy"}
          </Button>
        )}
      </div>
    </div>
  )
}
