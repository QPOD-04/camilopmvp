"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { generateStrategyAction, saveCampaignAction } from "@/lib/actions/campaigns"
import { AGE_RANGES, COUNTRIES, GOALS } from "@/lib/domain/constants"
import type { Campaign, Currency } from "@/lib/domain/types"
import { Chips, Notice, ShareBar } from "@/components/cadence/bits"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

export function StrategyView({ campaign }: { campaign: Campaign }) {
  const strategy = campaign.strategy
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [why, setWhy] = useState(true)
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const [primaryGoal, setPrimaryGoal] = useState(campaign.primaryGoal)
  const [country, setCountry] = useState(campaign.audience.country)
  const [city, setCity] = useState(campaign.audience.city)
  const [ages, setAges] = useState(campaign.audience.ageRanges)
  const [currency, setCurrency] = useState<Currency>(campaign.currency)
  const [budget, setBudget] = useState(String(campaign.budget))
  const [countMode, setCountMode] = useState(campaign.creatorCountMode)
  const [count, setCount] = useState(campaign.requestedCreatorCount ? String(campaign.requestedCreatorCount) : "")

  if (!strategy) {
    return (
      <Notice tone="warning" title="No strategy yet">
        Finish the brief and generate a plan.
        <Link href={`/campaigns/${campaign.id}/setup`} className="mt-3 block underline">Return to the brief</Link>
      </Notice>
    )
  }

  const tierTones = ["pine", "copper", "ink"] as const

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{campaign.name}</p>
          <h1 className="mt-1 text-4xl md:text-5xl">The plan</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="h-10" onClick={() => setOpen((value) => !value)}>Change strategy</Button>
          <Button className="h-10" render={<Link href={`/campaigns/${campaign.id}/creators`} />}>See creators</Button>
        </div>
      </div>

      {strategy.fellBackToMock ? (
        <Notice tone="warning" title="The external model did not return a usable plan">
          This version was written by Cadence&apos;s built-in planner so you still have a complete strategy.
        </Notice>
      ) : null}

      {open ? (
        <form
          className="grid gap-4 rounded-3xl border border-border bg-card p-5"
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
          <h2 className="text-2xl">Change the inputs that move the plan</h2>
          <label className="grid gap-2">
            <Label>Primary goal</Label>
            <select className="field" value={primaryGoal} onChange={(event) => setPrimaryGoal(event.target.value)}>
              {GOALS.map((goal) => (
                <option key={goal.id} value={goal.id}>{goal.label}</option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-2">
              <Label>Country</Label>
              <select className="field" value={country} onChange={(event) => setCountry(event.target.value)}>
                {COUNTRIES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-2">
              <Label>City</Label>
              <input className="field" value={city} onChange={(event) => setCity(event.target.value)} />
            </label>
          </div>
          <div>
            <Label>Age</Label>
            <div className="mt-2">
              <Chips options={AGE_RANGES} value={ages} onChange={setAges} />
            </div>
          </div>
          <div className="flex gap-2">
            {(["INR", "USD"] as Currency[]).map((option) => (
              <button key={option} type="button" className={`rounded-full border px-3 py-1.5 text-sm ${currency === option ? "bg-primary text-primary-foreground" : ""}`} onClick={() => setCurrency(option)}>{option}</button>
            ))}
          </div>
          <label className="grid gap-2">
            <Label>Budget</Label>
            <input className="field" value={budget} onChange={(event) => setBudget(event.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`rounded-full border px-3 py-1.5 text-sm ${countMode === "recommend" ? "bg-primary text-primary-foreground" : ""}`} onClick={() => setCountMode("recommend")}>Recommend a count</button>
            <button type="button" className={`rounded-full border px-3 py-1.5 text-sm ${countMode === "specified" ? "bg-primary text-primary-foreground" : ""}`} onClick={() => setCountMode("specified")}>I have a number</button>
          </div>
          {countMode === "specified" ? (
            <label className="grid gap-2">
              <Label>Creator count</Label>
              <input className="field" value={count} onChange={(event) => setCount(event.target.value)} />
            </label>
          ) : null}
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button type="submit" disabled={pending} className="h-10 w-fit">{pending ? "Rewriting…" : "Regenerate"}</Button>
        </form>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Objective", strategy.campaignSummary.primaryObjective],
          ["Market", strategy.campaignSummary.market],
          ["Budget", strategy.campaignSummary.budgetLabel],
          ["Creators", String(strategy.campaignSummary.recommendedCreatorCount)],
        ].map(([label, value]) => (
          <article key={label} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">{label}</p>
            <p className="mt-2 text-xl">{value}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-3xl border border-border bg-card p-5">
          <h2 className="text-3xl">Creator mix</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{strategy.recommendedCreatorMix.whyThisMix}</p>
          <ShareBar
            className="mt-5"
            items={strategy.recommendedCreatorMix.tiers.map((tier, index) => ({
              label: `${tier.label} · ${tier.count} · ${tier.followerRange}`,
              percent: tier.percent,
              tone: tierTones[index % tierTones.length],
            }))}
          />
          <ul className="mt-4 grid gap-2 text-sm">
            {strategy.recommendedCreatorMix.nicheMix.map((niche) => (
              <li key={niche.niche}><span className="font-medium">{niche.percent}% {niche.niche}.</span> {niche.role}</li>
            ))}
          </ul>
        </article>
        <article className="rounded-3xl border border-border bg-card p-5">
          <h2 className="text-3xl">Budget split</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{strategy.budgetStrategy.summary}</p>
          <ShareBar
            className="mt-5"
            items={strategy.budgetStrategy.allocations.map((row, index) => ({
              label: row.label,
              percent: row.percent,
              tone: tierTones[index % tierTones.length],
            }))}
          />
          <p className="mt-4 text-sm leading-6 text-muted-foreground">{strategy.budgetStrategy.databaseRateNote}</p>
          {strategy.budgetStrategy.planningFxNote ? <p className="mt-2 text-xs text-muted-foreground">{strategy.budgetStrategy.planningFxNote}</p> : null}
        </article>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <article className="rounded-3xl border border-border bg-card p-5 md:col-span-2">
          <h2 className="text-3xl">Content</h2>
          <p className="mt-3 text-sm leading-6">{strategy.contentStrategy.contentType}</p>
          <dl className="mt-4 grid gap-3 text-sm">
            <div><dt className="text-muted-foreground">Duration</dt><dd>{strategy.contentStrategy.videoDuration}</dd></div>
            <div><dt className="text-muted-foreground">Posts</dt><dd>{strategy.contentStrategy.postsPerCreator}</dd></div>
            <div><dt className="text-muted-foreground">Integration</dt><dd>{strategy.contentStrategy.integrationStyle}</dd></div>
            <div><dt className="text-muted-foreground">Organic or direct</dt><dd>{strategy.contentStrategy.organicVsDirect}</dd></div>
            <div><dt className="text-muted-foreground">CTA</dt><dd>{strategy.contentStrategy.cta}</dd></div>
          </dl>
          <p className="mt-4 text-sm leading-6">{strategy.contentStrategy.creativeDirection}</p>
          <ul className="mt-4 grid gap-2">
            {strategy.contentStrategy.hooks.map((hook) => (
              <li key={hook} className="rounded-xl bg-muted px-3 py-2 text-sm">{hook}</li>
            ))}
          </ul>
        </article>
        <article className="rounded-3xl border border-border bg-card p-5">
          <h2 className="text-3xl">Platforms</h2>
          <ul className="mt-4 grid gap-3">
            {strategy.recommendedCreatorMix.platformMix.map((platform) => (
              <li key={platform.platform}>
                <div className="flex justify-between text-sm"><span>{platform.platform}</span><span>{platform.percent}%</span></div>
                <p className="text-xs leading-5 text-muted-foreground">{platform.role}</p>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-3xl border border-border bg-card p-5">
          <h2 className="text-3xl">Posting</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            {[
              ["Launch", strategy.postingStrategy.launchTiming],
              ["Cadence", strategy.postingStrategy.cadence],
              ["First wave", strategy.postingStrategy.firstWave],
              ["Second wave", strategy.postingStrategy.secondWave],
              ["Optimise", strategy.postingStrategy.optimizationPeriod],
              ["Post first", strategy.postingStrategy.postFirst],
              ["Test", strategy.postingStrategy.testPlan],
            ].map(([label, value]) => (
              <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="leading-6">{value}</dd></div>
            ))}
          </dl>
        </article>
        <article className="rounded-3xl bg-primary p-5 text-primary-foreground">
          <h2 className="text-3xl">Seven days to first post</h2>
          <p className="mt-3 text-sm leading-6 text-primary-foreground/80">{strategy.campaignTimeline.targetStatement}</p>
          {strategy.campaignTimeline.riskNote ? <p className="mt-3 text-sm leading-6">{strategy.campaignTimeline.riskNote}</p> : null}
          <ol className="mt-5 grid gap-3">
            {strategy.campaignTimeline.phases.map((phase) => (
              <li key={phase.title} className="grid grid-cols-[72px_1fr] gap-3 text-sm">
                <span className="text-primary-foreground/70">{phase.day}</span>
                <span><span className="block font-medium">{phase.title}</span><span className="text-primary-foreground/80">{phase.detail}</span></span>
              </li>
            ))}
          </ol>
        </article>
      </section>

      <section>
        <h2 className="text-3xl">KPIs</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {strategy.kpis.map((kpi) => (
            <article key={kpi.name} className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">{kpi.group}</p>
              <h3 className="mt-1 text-lg font-medium">{kpi.name}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{kpi.why}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-card p-5">
        <button type="button" className="flex w-full items-center justify-between text-left" onClick={() => setWhy((value) => !value)}>
          <h2 className="text-3xl">Why this strategy?</h2>
          <span className="text-sm text-muted-foreground">{why ? "Hide" : "Show"}</span>
        </button>
        {why ? (
          <div className="mt-4 grid gap-4">
            {strategy.rationale.map((paragraph) => (
              <p key={paragraph} className="text-sm leading-7">{paragraph}</p>
            ))}
            <p className="text-sm leading-6 text-muted-foreground">{strategy.campaignSummary.countDecision}</p>
            <div>
              <p className="text-sm font-medium">Must-haves</p>
              <ul className="mt-2 list-disc pl-5 text-sm leading-6">
                {strategy.creatorProfile.mustHaves.map((item) => <li key={item}>{item}</li>)}
              </ul>
              <p className="mt-3 text-sm font-medium">Leave out</p>
              <ul className="mt-2 list-disc pl-5 text-sm leading-6">
                {strategy.creatorProfile.avoid.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  )
}
