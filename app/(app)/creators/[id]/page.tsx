import { notFound } from "next/navigation"
import { ArrowLeftIcon, SparklesIcon } from "lucide-react"
import { requireUser } from "@/lib/auth"
import { creditAccount, creatorProfile } from "@/lib/db/queries"
import { TIER_LABEL } from "@/lib/domain/constants"
import { formatDate, formatFollowers, formatMoney, formatPercent, platformLabel } from "@/lib/format"
import { CreatorActions } from "@/components/camilot/creator-actions"
import { CreatorAvatar } from "@/components/camilot/avatar"
import {
  DataList,
  Eyebrow,
  Meter,
  MetricRail,
  MetricRailItem,
  Metric,
  Notice,
  Panel,
  Section,
} from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"

export default async function CreatorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ campaign?: string }>
}) {
  const { id } = await params
  const query = await searchParams
  const user = await requireUser()
  const [profile, account] = await Promise.all([creatorProfile(user.id, id), creditAccount(user.id)])
  if (!profile) notFound()
  const { creator } = profile
  const campaign = profile.campaigns.find((item) => item.campaign.id === query.campaign)
  const metrics = creator.metrics
  const fit = campaign?.link?.fit ?? null
  const backHref = query.campaign ? `/campaigns/${query.campaign}/creators` : "/creators"

  return (
    <div className="grid grid-cols-1 max-w-4xl gap-10">
      <div>
        <a
          href={backHref}
          className="inline-flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeftIcon className="size-3.5" />
          Back to creators
        </a>
        <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <CreatorAvatar name={creator.name} className="size-14 text-base sm:size-16 sm:text-lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[1.75rem] leading-tight sm:text-[2.125rem]">{creator.name}</h1>
                {creator.isDemo ? <Badge variant="outline">Demo</Badge> : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                @{creator.handle} · {platformLabel(creator.platform)} · {creator.city}, {creator.country}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="secondary">{TIER_LABEL[creator.tier]}</Badge>
                <Badge variant="outline">{creator.niche}</Badge>
                {creator.subNiches.slice(0, 3).map((sub) => (
                  <Badge key={sub} variant="outline">
                    {sub}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {creator.isDemo ? (
        <Notice title="Demo profile">
          This creator is fictional and exists so you can test the product. The numbers are not a real
          performance history.
        </Notice>
      ) : null}

      {fit ? (
        <div className="rounded-xl border border-coral/20 bg-coral-soft p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <SparklesIcon className="size-3.5 text-coral" />
                <span className="eyebrow text-coral-ink/70">Why Camilot recommended this creator</span>
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-6">{fit.reason}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="metric text-4xl text-coral-ink">{fit.overall}</p>
              <p className="eyebrow mt-0.5 text-coral-ink/70">Fit score</p>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Audience", fit.audienceFit],
              ["Niche", fit.nicheFit],
              ["Content", fit.contentFit],
              ["Geography", fit.geographicFit],
              ["Performance", fit.performanceFit],
              ["Budget", fit.budgetFit],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[0.6875rem] text-coral-ink/80">{label}</span>
                  <span className="num text-[0.6875rem] font-semibold text-coral-ink">{value}</span>
                </div>
                <Meter className="mt-1.5 h-1" value={Number(value)} tone="coral" label={String(label)} />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <MetricRail columns={3}>
        <MetricRailItem>
          <Metric label="Followers" value={formatFollowers(metrics.followers)} />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Engagement rate" value={formatPercent(metrics.engagementRate)} />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Average views" value={formatFollowers(metrics.averageViews)} />
        </MetricRailItem>
      </MetricRail>

      <Section eyebrow="Audience" title="Who watches">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 sm:gap-14">
          <div className="grid grid-cols-1 gap-5">
            <div>
              <Eyebrow>Gender split</Eyebrow>
              <ul className="mt-3 grid grid-cols-1 gap-3">
                {[
                  ["Women", metrics.audienceGender.female, "coral"],
                  ["Men", metrics.audienceGender.male, "cobalt"],
                  ["Other", metrics.audienceGender.other, "teal"],
                ].map(([label, value, tone]) => (
                  <li key={String(label)}>
                    <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
                      <span>{label}</span>
                      <span className="num font-medium">{value}%</span>
                    </div>
                    <Meter
                      className="mt-1.5"
                      value={Number(value)}
                      tone={tone as "coral" | "cobalt" | "teal"}
                      label={String(label)}
                    />
                  </li>
                ))}
              </ul>
            </div>
            <DataList items={[{ label: "Dominant age band", value: metrics.audienceAge }]} />
          </div>
          <div>
            <Eyebrow>Top geographies</Eyebrow>
            <ul className="mt-3 grid grid-cols-1 gap-3">
              {metrics.audienceGeography.map((row) => (
                <li key={row.country}>
                  <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
                    <span>{row.country}</span>
                    <span className="num font-medium">{row.percent}%</span>
                  </div>
                  <Meter className="mt-1.5" value={row.percent} tone="ink" label={row.country} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section eyebrow="Profile" title="Content and commercials">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 sm:gap-14">
          <DataList
            items={[
              { label: "Languages", value: creator.languages.join(", ") },
              { label: "Formats", value: creator.contentFormats.join(", ") },
              { label: "Typical duration", value: `${metrics.averageVideoDurationSec}s` },
              { label: "Creator type", value: creator.creatorType },
            ]}
          />
          <DataList
            items={[
              {
                label: "Recorded rate range",
                value:
                  metrics.estimatedRateMin != null && metrics.rateCurrency
                    ? `${formatMoney(metrics.estimatedRateMin, metrics.rateCurrency)}–${formatMoney(metrics.estimatedRateMax ?? metrics.estimatedRateMin, metrics.rateCurrency)}`
                    : "Not recorded",
              },
              { label: "Past categories", value: creator.previousCategories.join(", ") || "—" },
              { label: "Last verified", value: formatDate(metrics.lastVerifiedAt) },
            ]}
          />
        </div>
        {creator.internalNotes ? (
          <Panel tone="sunken">
            <Eyebrow>Notes</Eyebrow>
            <p className="mt-2 text-[0.8125rem] leading-6 text-muted-foreground">{creator.internalNotes}</p>
          </Panel>
        ) : null}
      </Section>

      <div className="border-t border-border pt-6">
        <CreatorActions
          creatorId={creator.id}
          saved={profile.saved}
          campaignId={query.campaign}
          relationship={campaign?.link?.relationship ?? null}
          balance={account?.balance ?? 0}
        />
      </div>
    </div>
  )
}
