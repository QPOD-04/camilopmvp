"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { cn } from "cn"
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, SparklesIcon } from "lucide-react"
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
import {
  Chips,
  Eyebrow,
  Field,
  Notice,
  Panel,
  SegmentedControl,
  SingleChips,
  Spinner,
} from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

const STEPS = [
  { label: "Goal", hint: "What this campaign has to achieve" },
  { label: "Audience", hint: "Who the work has to reach" },
  { label: "Budget", hint: "What you have to spend" },
  { label: "Timing", hint: "When it has to be live" },
]

const HANDOFF = [
  "Shortlist approval",
  "Outreach",
  "Negotiation",
  "Briefing",
  "Content creation",
  "Approval",
  "First post",
]

function StepRail({ step, onJump }: { step: number; onJump: (index: number) => void }) {
  return (
    <ol className="grid grid-cols-1 gap-1">
      {STEPS.map((item, index) => {
        const done = index < step
        const current = index === step
        return (
          <li key={item.label}>
            <button
              type="button"
              onClick={() => (index <= step ? onJump(index) : undefined)}
              disabled={index > step}
              className={cn(
                "flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150",
                current && "bg-surface-sunken",
                index <= step ? "cursor-pointer hover:bg-surface-sunken" : "cursor-default"
              )}
            >
              <span
                className={cn(
                  "num mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[0.6875rem] font-semibold",
                  done && "bg-primary text-primary-foreground",
                  current && "bg-coral text-white",
                  !done && !current && "border border-border text-subtle"
                )}
              >
                {done ? <CheckIcon className="size-3" /> : index + 1}
              </span>
              <span className="min-w-0">
                <span
                  className={cn(
                    "block text-[0.8125rem] font-medium",
                    current || done ? "text-foreground" : "text-subtle"
                  )}
                >
                  {item.label}
                </span>
                <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{item.hint}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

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
  const [count, setCount] = useState(
    campaign.requestedCreatorCount ? String(campaign.requestedCreatorCount) : ""
  )
  const [timing, setTiming] = useState<CampaignTiming>(campaign.timing)
  const [moreAudience, setMoreAudience] = useState(
    Boolean(audience.city || audience.notes || audience.interests.length)
  )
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

  const brandLabel = brand.profile.brandName || brand.profile.product || "your brand"

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
      <div className="lg:sticky lg:top-12 lg:self-start">
        <Eyebrow className="mb-4 hidden lg:block">Campaign brief</Eyebrow>
        {/* Mobile keeps a compact bar; the desktop rail is too tall for phones. */}
        <div className="flex items-center gap-3 lg:hidden">
          <span className="num text-xs font-medium text-muted-foreground">
            Step {step + 1} of {STEPS.length}
          </span>
          <div className="flex flex-1 gap-1">
            {STEPS.map((item, index) => (
              <span
                key={item.label}
                className={cn(
                  "h-1 flex-1 rounded-full",
                  index < step && "bg-primary/35",
                  index === step && "bg-coral",
                  index > step && "bg-surface-sunken"
                )}
              />
            ))}
          </div>
        </div>
        <div className="hidden lg:block">
          <StepRail step={step} onJump={setStep} />
        </div>
      </div>

      <div className="grid grid-cols-1 min-w-0 gap-8">
        <header>
          <Eyebrow>Briefing {brandLabel}</Eyebrow>
          {/* The campaign name doubles as the page heading, so it stays editable in place. */}
          <h1 className="mt-2.5">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-label="Campaign name"
              className="w-full rounded-md border border-transparent bg-transparent px-0 font-display text-[1.75rem] leading-tight font-semibold tracking-[-0.03em] outline-none transition-colors duration-150 hover:border-border focus:border-ring focus:px-2.5 sm:text-[2.125rem]"
            />
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Answer four questions. Camilot turns them into a full influencer strategy — creator mix,
            content plan, budget split and a seven-day path to the first post.
          </p>
        </header>

        {step === 0 ? (
          <section className="grid grid-cols-1 gap-7">
            <div>
              <h2 className="text-xl sm:text-2xl">What should this campaign do?</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                Pick one primary goal. It drives the creator tiers, the content format and the KPIs.
              </p>
            </div>
            <SingleChips options={GOALS} value={primaryGoal} onChange={setPrimaryGoal} />
            <div>
              <p className="text-[0.8125rem] font-medium">Secondary goals</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Optional. These shape the content mix without overriding the primary goal.
              </p>
              <Chips
                className="mt-3"
                options={GOALS.filter((goal) => goal.id !== primaryGoal).map((goal) => goal.label)}
                value={secondaryGoals.map((id) => GOALS.find((goal) => goal.id === id)?.label ?? id)}
                onChange={(labels) =>
                  setSecondaryGoals(
                    labels
                      .map((label) => GOALS.find((goal) => goal.label === label)?.id ?? label)
                      .filter((id) => id !== primaryGoal)
                  )
                }
              />
            </div>
            <Field
              label="What does success look like?"
              hint="Written in your words. Camilot quotes it back in the strategy rationale."
            >
              <Textarea
                value={successDefinition}
                onChange={(event) => setSuccessDefinition(event.target.value)}
                placeholder="Example: 30 usable videos and a clear read on which hook people finish."
              />
            </Field>
          </section>
        ) : null}

        {step === 1 ? (
          <section className="grid grid-cols-1 gap-7">
            <div>
              <h2 className="text-xl sm:text-2xl">Who is this for?</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                Creator recommendations are scored against this audience, so the closer this is, the
                sharper the shortlist.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <Field label="Country">
                <select
                  className="field"
                  value={audience.country}
                  onChange={(event) => setAudience({ ...audience, country: event.target.value })}
                >
                  <option value="">Select a market</option>
                  {COUNTRIES.map((country) => (
                    <option key={country}>{country}</option>
                  ))}
                </select>
              </Field>
              <Field label="Gender" optional>
                <Chips
                  options={GENDERS}
                  value={audience.gender ? [audience.gender] : []}
                  onChange={(values) => setAudience({ ...audience, gender: values.at(-1) ?? "" })}
                />
              </Field>
            </div>
            <div>
              <p className="text-[0.8125rem] font-medium">Age range</p>
              <Chips
                className="mt-2.5"
                options={AGE_RANGES}
                value={audience.ageRanges}
                onChange={(ageRanges) => setAudience({ ...audience, ageRanges })}
              />
            </div>
            <div>
              <button
                type="button"
                className="text-[0.8125rem] font-medium underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
                onClick={() => setMoreAudience((value) => !value)}
              >
                {moreAudience ? "Hide extra audience detail" : "Add city, language, interests"}
              </button>
              {moreAudience ? (
                <Panel tone="sunken" className="mt-4 grid grid-cols-1 gap-6">
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <Field label="City or region" optional>
                      <input
                        className="field"
                        value={audience.city}
                        onChange={(event) => setAudience({ ...audience, city: event.target.value })}
                      />
                    </Field>
                    <Field label="Language" optional>
                      <select
                        className="field"
                        value={audience.language}
                        onChange={(event) => setAudience({ ...audience, language: event.target.value })}
                      >
                        <option value="">No preference</option>
                        {LANGUAGES.map((language) => (
                          <option key={language}>{language}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <div>
                    <p className="text-[0.8125rem] font-medium">Interests</p>
                    <Chips
                      className="mt-2.5"
                      options={INTERESTS}
                      value={audience.interests}
                      onChange={(interests) => setAudience({ ...audience, interests })}
                    />
                  </div>
                  <div>
                    <p className="text-[0.8125rem] font-medium">Audience type</p>
                    <Chips
                      className="mt-2.5"
                      options={AUDIENCE_TYPES}
                      value={audience.audienceType}
                      onChange={(audienceType) => setAudience({ ...audience, audienceType })}
                    />
                  </div>
                  <div>
                    <p className="text-[0.8125rem] font-medium">B2B or B2C</p>
                    <Chips
                      className="mt-2.5"
                      options={["B2C", "B2B", "Both"]}
                      value={audience.businessModel ? [audience.businessModel] : []}
                      onChange={(values) =>
                        setAudience({
                          ...audience,
                          businessModel: (values.at(-1) as Audience["businessModel"]) ?? "",
                        })
                      }
                    />
                  </div>
                  <Field label="Anything else" optional>
                    <Textarea
                      value={audience.notes}
                      onChange={(event) => setAudience({ ...audience, notes: event.target.value })}
                    />
                  </Field>
                </Panel>
              ) : null}
            </div>
          </section>
        ) : null}

        {step === 2 ? (
          <section className="grid grid-cols-1 gap-7">
            <div>
              <h2 className="text-xl sm:text-2xl">What is the budget?</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                The budget sets the creator tiers and the roster size. Camilot splits it across
                creator fees, content and contingency in the strategy.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end">
              <Field label="Currency">
                <SegmentedControl
                  ariaLabel="Currency"
                  options={[
                    { id: "INR", label: "INR" },
                    { id: "USD", label: "USD" },
                  ]}
                  value={currency}
                  onChange={setCurrency}
                />
              </Field>
              <Field label="Total campaign budget">
                <input
                  className="field"
                  inputMode="decimal"
                  value={budget}
                  onChange={(event) => setBudget(event.target.value)}
                  placeholder={currency === "INR" ? "500000" : "8000"}
                />
              </Field>
            </div>
            <div>
              <p className="text-[0.8125rem] font-medium">Do you already know how many creators you want?</p>
              <SingleChips
                className="mt-2.5"
                options={[
                  { id: "specified", label: "Yes, I have a number", hint: "Treated as a hard constraint" },
                  { id: "recommend", label: "No, recommend the number", hint: "Sized from budget and goal" },
                ]}
                value={countMode}
                onChange={(next) => setCountMode(next as typeof countMode)}
              />
            </div>
            {countMode === "specified" ? (
              <Field
                label="Creator count"
                hint="This is a constraint. If it fights the budget, the strategy will say so."
              >
                <input
                  className="field"
                  inputMode="numeric"
                  value={count}
                  onChange={(event) => setCount(event.target.value)}
                />
              </Field>
            ) : (
              <Notice>
                Camilot will size the roster from the budget and the goal, then explain the mix in the
                strategy.
              </Notice>
            )}
          </section>
        ) : null}

        {step === 3 ? (
          <section className="grid grid-cols-1 gap-7">
            <div>
              <h2 className="text-xl sm:text-2xl">When does this need to be live?</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                Target: first campaign video live within 7 days of creator shortlist approval, subject to
                brand and creator dependencies.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <Field label="Desired start" optional>
                <input
                  type="date"
                  className="field"
                  value={timing.startDate}
                  onChange={(event) => setTiming({ ...timing, startDate: event.target.value })}
                />
              </Field>
              <Field label="Product launch date" optional>
                <input
                  type="date"
                  className="field"
                  value={timing.launchDate}
                  onChange={(event) => setTiming({ ...timing, launchDate: event.target.value })}
                />
              </Field>
              <Field label="Duration">
                <select
                  className="field"
                  value={timing.durationWeeks}
                  onChange={(event) => setTiming({ ...timing, durationWeeks: Number(event.target.value) })}
                >
                  {[2, 4, 6, 8, 12].map((weeks) => (
                    <option key={weeks} value={weeks}>
                      {weeks} weeks
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Desired first post" optional>
                <input
                  type="date"
                  className="field"
                  value={timing.desiredFirstPost}
                  onChange={(event) => setTiming({ ...timing, desiredFirstPost: event.target.value })}
                />
              </Field>
            </div>
            <Field label="Important dates" optional>
              <Textarea
                value={timing.importantDates}
                onChange={(event) => setTiming({ ...timing, importantDates: event.target.value })}
                placeholder="A sale, a launch event, a retail date."
              />
            </Field>
            <div>
              <Eyebrow>What happens after approval</Eyebrow>
              <ol className="mt-3 grid grid-cols-1 gap-0 sm:grid-cols-2">
                {HANDOFF.map((item, index) => (
                  <li
                    key={item}
                    className="flex items-center gap-3 border-b border-border py-2.5 text-[0.8125rem] last:border-b-0"
                  >
                    <span className="num text-xs text-subtle">{String(index + 1).padStart(2, "0")}</span>
                    {item}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        ) : null}

        {error ? <Notice tone="error">{error}</Notice> : null}

        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
          {step > 0 ? (
            <Button type="button" variant="outline" onClick={() => setStep((value) => value - 1)}>
              <ArrowLeftIcon />
              Back
            </Button>
          ) : null}
          {step < 3 ? (
            <Button
              type="button"
              disabled={pending}
              onClick={() => saveAnd(() => setStep((value) => value + 1))}
            >
              {pending ? <Spinner /> : null}
              {pending ? "Saving" : "Continue"}
              {pending ? null : <ArrowRightIcon />}
            </Button>
          ) : (
            <Button
              type="button"
              variant="brand"
              size="lg"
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
              {pending ? <Spinner /> : <SparklesIcon />}
              {pending ? "Writing the strategy" : "Generate strategy"}
            </Button>
          )}
          <p className="text-xs text-muted-foreground">Saved to the brief as you move between steps.</p>
        </div>
      </div>
    </div>
  )
}
