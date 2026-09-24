"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { cn } from "cn"
import {
  ArrowRightIcon,
  CheckIcon,
  MinusIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
} from "lucide-react"
import { generateStrategyAction, saveCampaignAction } from "@/lib/actions/campaigns"
import { AGE_RANGES, COUNTRIES, GOALS } from "@/lib/domain/constants"
import type { Campaign, Currency } from "@/lib/domain/types"
import { formatDate } from "@/lib/format"
import {
  Chips,
  DataList,
  Disclosure,
  Eyebrow,
  Field,
  Metric,
  MetricRail,
  MetricRailItem,
  Meter,
  Notice,
  Panel,
  SegmentedControl,
  Section,
  ShareBar,
  Spinner,
  StatusDot,
  type BarTone,
} from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

const TONES: BarTone[] = ["ink", "coral", "cobalt", "teal", "amber"]

const PROVIDER_LABEL: Record<string, string> = {
  mock: "Camilot planner",
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Gemini",
}

export function StrategyView({ campaign }: { campaign: Campaign }) {
  const strategy = campaign.strategy
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const [primaryGoal, setPrimaryGoal] = useState(campaign.primaryGoal)
  const [country, setCountry] = useState(campaign.audience.country)
  const [city, setCity] = useState(campaign.audience.city)
  const [ages, setAges] = useState(campaign.audience.ageRanges)
  const [currency, setCurrency] = useState<Currency>(campaign.currency)
  const [budget, setBudget] = useState(String(campaign.budget))
  const [countMode, setCountMode] = useState(campaign.creatorCountMode)
  const [count, setCount] = useState(
    campaign.requestedCreatorCount ? String(campaign.requestedCreatorCount) : ""
  )

  if (!strategy) {
    return (
      <Notice tone="warning" title="No strategy yet">
        Finish the brief and generate a plan.{" "}
        <a href={`/campaigns/${campaign.id}/setup`} className="underline">
          Return to the brief
        </a>
      </Notice>
    )
  }

  const summary = strategy.campaignSummary
  const mix = strategy.recommendedCreatorMix
  const content = strategy.contentStrategy
  const posting = strategy.postingStrategy
  const timeline = strategy.campaignTimeline
  const budgetPlan = strategy.budgetStrategy

  const kpiGroups = strategy.kpis.reduce<Record<string, typeof strategy.kpis>>((groups, kpi) => {
    groups[kpi.group] = [...(groups[kpi.group] ?? []), kpi]
    return groups
  }, {})

  return (
    <div className="grid grid-cols-1 gap-12">
      <div className="grid grid-cols-1 gap-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <Eyebrow>{campaign.name}</Eyebrow>
            <h1 className="mt-2.5 text-[1.75rem] leading-[1.1] sm:text-[2.125rem] lg:text-[2.5rem]">
              Campaign strategy
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem] text-muted-foreground">
              <SparklesIcon className="size-3.5 text-coral" />
              Written by {PROVIDER_LABEL[strategy.provider] ?? strategy.provider}
              <span className="text-subtle">·</span>
              {formatDate(strategy.generatedAt)}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="outline" onClick={() => setOpen((value) => !value)}>
              <SlidersHorizontalIcon />
              {open ? "Close inputs" : "Change inputs"}
            </Button>
            <Button nativeButton={false} render={<a href={`/campaigns/${campaign.id}/creators`} />}>
              See creators
              <ArrowRightIcon />
            </Button>
          </div>
        </div>

        {strategy.fellBackToMock ? (
          <Notice tone="warning" title="The external model did not return a usable plan">
            This version was written by Camilot&apos;s built-in planner so you still have a complete
            strategy.
          </Notice>
        ) : null}

        {open ? (
          <form
            className="grid grid-cols-1 gap-6 rounded-xl border border-border bg-card p-6"
            onSubmit={(event) => {
              event.preventDefault()
              setError("")
              start(async () => {
                const saved = await saveCampaignAction(campaign.id, {
                  primaryGoal,
                  audience: { ...campaign.audience, country, city, ageRanges: ages },
                  currency,
                  budget: Number(budget) || 0,
                  creatorCountMode: countMode,
                  requestedCreatorCount: countMode === "specified" ? Number(count) || null : null,
                })
                if (!saved.ok) {
                  setError(saved.error)
                  return
                }
                const result = await generateStrategyAction(campaign.id)
                if (!result.ok) {
                  setError(result.error)
                  return
                }
                setOpen(false)
                router.refresh()
              })
            }}
          >
            <div>
              <h2 className="text-lg sm:text-xl">Change the inputs that move the plan</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Regenerating rewrites the whole strategy. Creator recommendations are rescored against it.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <Field label="Primary goal">
                <select
                  className="field"
                  value={primaryGoal}
                  onChange={(event) => setPrimaryGoal(event.target.value)}
                >
                  {GOALS.map((goal) => (
                    <option key={goal.id} value={goal.id}>
                      {goal.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Country">
                <select className="field" value={country} onChange={(event) => setCountry(event.target.value)}>
                  {COUNTRIES.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </Field>
              <Field label="City" optional>
                <input className="field" value={city} onChange={(event) => setCity(event.target.value)} />
              </Field>
              <Field label="Budget">
                <div className="flex gap-2">
                  <SegmentedControl
                    ariaLabel="Currency"
                    options={[
                      { id: "INR", label: "INR" },
                      { id: "USD", label: "USD" },
                    ]}
                    value={currency}
                    onChange={setCurrency}
                  />
                  <input
                    className="field"
                    inputMode="decimal"
                    value={budget}
                    onChange={(event) => setBudget(event.target.value)}
                  />
                </div>
              </Field>
            </div>
            <div>
              <p className="text-[0.8125rem] font-medium">Age range</p>
              <Chips className="mt-2.5" options={AGE_RANGES} value={ages} onChange={setAges} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[auto_minmax(0,16rem)] sm:items-end">
              <Field label="Creator count">
                <SegmentedControl
                  ariaLabel="Creator count mode"
                  options={[
                    { id: "recommend", label: "Recommend" },
                    { id: "specified", label: "I have a number" },
                  ]}
                  value={countMode}
                  onChange={setCountMode}
                />
              </Field>
              {countMode === "specified" ? (
                <Field label="How many">
                  <input
                    className="field"
                    inputMode="numeric"
                    value={count}
                    onChange={(event) => setCount(event.target.value)}
                  />
                </Field>
              ) : null}
            </div>
            {error ? <Notice tone="error">{error}</Notice> : null}
            <div className="flex items-center gap-3 border-t border-border pt-5">
              <Button type="submit" variant="brand" disabled={pending}>
                {pending ? <Spinner /> : <SparklesIcon />}
                {pending ? "Rewriting the plan" : "Regenerate strategy"}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : null}
      </div>

      {/* Objective ------------------------------------------------------- */}
      <section className="grid grid-cols-1 gap-6">
        <div className="rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8">
          <Eyebrow className="text-primary-foreground/55">Primary objective</Eyebrow>
          <p className="mt-3 max-w-3xl font-display text-xl leading-[1.35] font-medium tracking-[-0.02em] sm:text-2xl">
            {summary.primaryObjective}
          </p>
          {summary.secondaryObjectives.length ? (
            <div className="mt-6 flex flex-wrap gap-2">
              {summary.secondaryObjectives.map((objective) => (
                <span
                  key={objective}
                  className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-primary-foreground/85"
                >
                  {objective}
                </span>
              ))}
            </div>
          ) : null}
        </div>
        <MetricRail columns={4}>
          <MetricRailItem>
            <Metric label="Market" value={<span className="text-xl sm:text-2xl">{summary.market}</span>} />
          </MetricRailItem>
          <MetricRailItem>
            <Metric
              label="Budget"
              value={<span className="text-xl sm:text-2xl">{summary.budgetLabel}</span>}
            />
          </MetricRailItem>
          <MetricRailItem>
            <Metric
              label="Creators"
              value={summary.recommendedCreatorCount}
              tone="coral"
              hint={
                summary.requestedCreatorCount != null &&
                summary.requestedCreatorCount !== summary.recommendedCreatorCount
                  ? `You asked for ${summary.requestedCreatorCount}`
                  : undefined
              }
            />
          </MetricRailItem>
          <MetricRailItem>
            <Metric
              label="First post target"
              value={<span className="text-xl sm:text-2xl">{timeline.firstPostTarget}</span>}
            />
          </MetricRailItem>
        </MetricRail>
        <Panel tone="sunken">
          <Eyebrow>Target audience</Eyebrow>
          <p className="mt-2 text-sm leading-6">{summary.targetAudience}</p>
        </Panel>
      </section>

      {/* Creator strategy ------------------------------------------------ */}
      <Section
        eyebrow="Creator strategy"
        title="The roster and why it is shaped this way"
        description={mix.whyThisMix}
      >
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
          <div className="grid grid-cols-1 gap-6">
            <div>
              <Eyebrow>Tier mix</Eyebrow>
              <ShareBar
                className="mt-3"
                items={mix.tiers.map((tier, index) => ({
                  label: tier.label,
                  detail: `${tier.count} creator${tier.count === 1 ? "" : "s"} · ${tier.followerRange}`,
                  percent: tier.percent,
                  tone: TONES[index % TONES.length],
                }))}
              />
            </div>
            <ul className="grid grid-cols-1 gap-3.5">
              {mix.tiers.map((tier, index) => (
                <li key={tier.tier} className="flex gap-3 border-t border-border pt-3.5">
                  <span
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"][index % 5]
                    )}
                    aria-hidden
                  />
                  <p className="text-[0.8125rem] leading-6 text-muted-foreground">
                    <span className="font-medium text-foreground">{tier.label}.</span> {tier.why}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-1 gap-6">
            <div>
              <Eyebrow>Niche mix</Eyebrow>
              <ul className="mt-3 grid grid-cols-1 gap-4">
                {mix.nicheMix.map((niche) => (
                  <li key={niche.niche}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium">{niche.niche}</span>
                      <span className="num text-sm font-medium">{niche.percent}%</span>
                    </div>
                    <Meter className="mt-2" value={niche.percent} tone="cobalt" label={niche.niche} />
                    <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{niche.role}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <Eyebrow>Platform split</Eyebrow>
              <ul className="mt-3 grid grid-cols-1 gap-4">
                {mix.platformMix.map((platform) => (
                  <li key={platform.platform}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium">{platform.platform}</span>
                      <span className="num text-sm font-medium">{platform.percent}%</span>
                    </div>
                    <Meter className="mt-2" value={platform.percent} tone="coral" label={platform.platform} />
                    <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{platform.role}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Section>

      {/* Creator profile ------------------------------------------------- */}
      <Section eyebrow="Creator profile" title="What a good fit looks like" description={strategy.creatorProfile.summary}>
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2">
          <div className="bg-card p-5">
            <div className="flex items-center gap-2">
              <CheckIcon className="size-3.5 text-success" />
              <p className="eyebrow">Must have</p>
            </div>
            <ul className="mt-3.5 grid grid-cols-1 gap-2.5">
              {strategy.creatorProfile.mustHaves.map((item) => (
                <li key={item} className="text-[0.8125rem] leading-6">
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-card p-5">
            <div className="flex items-center gap-2">
              <MinusIcon className="size-3.5 text-destructive" />
              <p className="eyebrow">Leave out</p>
            </div>
            <ul className="mt-3.5 grid grid-cols-1 gap-2.5">
              {strategy.creatorProfile.avoid.map((item) => (
                <li key={item} className="text-[0.8125rem] leading-6 text-muted-foreground">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
        {mix.creatorTypes.length || mix.audienceCharacteristics.length ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {/* These arrive as full sentences, so they wrap as prose instead of sitting in badges. */}
            {mix.creatorTypes.length ? (
              <div>
                <Eyebrow>Creator types</Eyebrow>
                <ul className="mt-3 grid grid-cols-1 gap-2.5">
                  {mix.creatorTypes.map((type) => (
                    <li key={type} className="flex gap-2.5 text-[0.8125rem] leading-6">
                      <StatusDot tone="cobalt" className="mt-2.5" />
                      <span className="min-w-0">{type}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {mix.audienceCharacteristics.length ? (
              <div>
                <Eyebrow>Audience signals</Eyebrow>
                <ul className="mt-3 grid grid-cols-1 gap-2.5">
                  {mix.audienceCharacteristics.map((item) => (
                    <li key={item} className="flex gap-2.5 text-[0.8125rem] leading-6 text-muted-foreground">
                      <StatusDot tone="coral" className="mt-2.5" />
                      <span className="min-w-0">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </Section>

      {/* Content -------------------------------------------------------- */}
      <Section eyebrow="Content strategy" title="What the creators actually make" description={content.contentType}>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
          <div className="grid grid-cols-1 gap-6">
            <DataList
              items={[
                { label: "Video duration", value: content.videoDuration },
                { label: "Posts per creator", value: content.postsPerCreator },
                { label: "Total assets", value: content.totalAssets },
                { label: "Integration style", value: content.integrationStyle },
                { label: "Organic or direct", value: content.organicVsDirect },
                { label: "Call to action", value: content.cta },
              ]}
            />
            {content.formats.length ? (
              <div>
                <Eyebrow>Formats</Eyebrow>
                <ul className="mt-3 grid grid-cols-1 gap-3">
                  {content.formats.map((format) => (
                    <li key={format.name} className="border-t border-border pt-3">
                      <p className="text-[0.8125rem] font-medium">{format.name}</p>
                      <p className="mt-0.5 text-[0.8125rem] leading-6 text-muted-foreground">{format.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
          <div className="grid grid-cols-1 gap-6">
            <Panel tone="coral">
              <Eyebrow className="text-coral-ink/70">Creative direction</Eyebrow>
              <p className="mt-2 text-sm leading-6">{content.creativeDirection}</p>
            </Panel>
            {content.hooks.length ? (
              <div>
                <Eyebrow>Hooks to test</Eyebrow>
                <ol className="mt-3 grid grid-cols-1 gap-2">
                  {content.hooks.map((hook, index) => (
                    <li
                      key={hook}
                      className="flex gap-3 rounded-lg bg-surface-sunken px-3.5 py-2.5 text-[0.8125rem] leading-6"
                    >
                      <span className="num shrink-0 text-subtle">{String(index + 1).padStart(2, "0")}</span>
                      {hook}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        </div>
      </Section>

      {/* Budget --------------------------------------------------------- */}
      <Section eyebrow="Budget allocation" title="Where the money goes" description={budgetPlan.summary}>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
          <ShareBar
            items={budgetPlan.allocations.map((row, index) => ({
              label: row.label,
              detail: row.detail,
              percent: row.percent,
              tone: TONES[index % TONES.length],
            }))}
          />
          <div className="grid grid-cols-1 gap-4 text-[0.8125rem] leading-6 text-muted-foreground">
            <p>{budgetPlan.databaseRateNote}</p>
            {budgetPlan.planningFxNote ? <p className="text-xs">{budgetPlan.planningFxNote}</p> : null}
          </div>
        </div>
      </Section>

      {/* Posting + timeline --------------------------------------------- */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
        <Section eyebrow="Posting strategy" title="How it goes live">
          <DataList
            items={[
              { label: "Launch timing", value: posting.launchTiming },
              { label: "Cadence", value: posting.cadence },
              { label: "Staggering", value: posting.staggering },
              { label: "First wave", value: posting.firstWave },
              { label: "Second wave", value: posting.secondWave },
              { label: "Optimisation window", value: posting.optimizationPeriod },
              { label: "Post first", value: posting.postFirst },
              { label: "Test plan", value: posting.testPlan },
            ]}
          />
        </Section>

        <div className="rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8">
          <Eyebrow className="text-primary-foreground/55">Seven days to first post</Eyebrow>
          <h2 className="mt-2.5 text-xl leading-tight text-primary-foreground sm:text-2xl">
            {timeline.firstPostTarget}
          </h2>
          <p className="mt-3 text-[0.8125rem] leading-6 text-primary-foreground/70">
            {timeline.targetStatement}
          </p>
          <ol className="mt-7 grid grid-cols-1 gap-0">
            {timeline.phases.map((phase, index) => (
              <li key={phase.title} className="relative grid grid-cols-[3.5rem_minmax(0,1fr)] gap-4 pb-6 last:pb-0">
                {index < timeline.phases.length - 1 ? (
                  <span
                    className="absolute top-2.5 left-[3.75rem] h-full w-px bg-white/15"
                    aria-hidden
                  />
                ) : null}
                <span className="num pt-0.5 text-xs text-primary-foreground/55">{phase.day}</span>
                <span className="relative pl-5">
                  <span
                    className="absolute top-1.5 left-0 size-2 rounded-full bg-coral ring-3 ring-[oklch(0.27_0.085_272)]"
                    aria-hidden
                  />
                  <span className="block text-[0.8125rem] font-medium">{phase.title}</span>
                  <span className="mt-0.5 block text-[0.8125rem] leading-6 text-primary-foreground/70">
                    {phase.detail}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          {timeline.riskNote ? (
            <p className="mt-5 rounded-lg bg-white/8 px-4 py-3 text-xs leading-6 text-primary-foreground/80">
              {timeline.riskNote}
            </p>
          ) : null}
        </div>
      </div>

      {/* KPIs ----------------------------------------------------------- */}
      <Section eyebrow="Measurement" title="KPIs this plan is judged on">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(kpiGroups).map(([group, kpis]) => (
            <div key={group}>
              <Eyebrow>{group}</Eyebrow>
              <ul className="mt-3 grid grid-cols-1 gap-4">
                {kpis.map((kpi) => (
                  <li key={kpi.name} className="border-t border-border pt-3">
                    <p className="text-sm font-medium">{kpi.name}</p>
                    <p className="mt-1 text-[0.8125rem] leading-6 text-muted-foreground">{kpi.why}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      {/* Reasoning ------------------------------------------------------ */}
      <Disclosure
        title="Why this strategy"
        hint="The reasoning behind the mix, the count and the budget split"
        defaultOpen
      >
        <div className="grid grid-cols-1 gap-4">
          {strategy.rationale.map((paragraph) => (
            <p key={paragraph} className="max-w-3xl text-sm leading-7">
              {paragraph}
            </p>
          ))}
          {summary.countDecision ? (
            <Panel tone="sunken" className="max-w-3xl">
              <Eyebrow>Creator count decision</Eyebrow>
              <p className="mt-2 text-[0.8125rem] leading-6">{summary.countDecision}</p>
            </Panel>
          ) : null}
        </div>
      </Disclosure>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
        <Button nativeButton={false} render={<a href={`/campaigns/${campaign.id}/creators`} />}>
          See recommended creators
          <ArrowRightIcon />
        </Button>
        <Button nativeButton={false} variant="ghost" render={<a href={`/campaigns/${campaign.id}`} />}>
          Campaign workspace
        </Button>
      </div>
    </div>
  )
}
