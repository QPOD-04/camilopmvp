import Link from "next/link"
import { notFound } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { creditSummary, creatorProfile } from "@/lib/db/queries"
import { formatDate, formatFollowers, formatMoney, formatPercent, platformLabel } from "@/lib/format"
import { CreatorActions } from "@/components/cadence/creator-actions"
import { CreatorAvatar } from "@/components/cadence/avatar"
import { Notice } from "@/components/cadence/bits"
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
  const [profile, credits] = await Promise.all([creatorProfile(user.id, id), creditSummary(user.id)])
  if (!profile) notFound()
  const { creator } = profile
  const campaign = profile.campaigns.find((item) => item.campaign.id === query.campaign)
  const metrics = creator.metrics
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      {creator.isDemo ? (
        <Notice title="Demo profile">This creator is fictional and exists so you can test the product. The numbers are not a real performance history.</Notice>
      ) : null}
      <div className="flex gap-4">
        <CreatorAvatar name={creator.name} className="size-16 text-lg" />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-4xl">{creator.name}</h1>
            {creator.isDemo ? <Badge variant="outline">Demo</Badge> : null}
          </div>
          <p className="text-muted-foreground">@{creator.handle} · {platformLabel(creator.platform)} · {creator.city}, {creator.country}</p>
        </div>
      </div>
      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          ["Followers", formatFollowers(metrics.followers)],
          ["Engagement", formatPercent(metrics.engagementRate)],
          ["Average views", formatFollowers(metrics.averageViews)],
          ["Tier", creator.tier],
          ["Audience age", metrics.audienceAge],
          ["Audience", `${metrics.audienceGender.female}% women`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-border bg-card p-4">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-lg capitalize">{value}</dd>
          </div>
        ))}
      </dl>
      <section className="grid gap-2 text-sm leading-6">
        <p><span className="text-muted-foreground">Niche.</span> {creator.niche} · {creator.subNiches.join(", ")}</p>
        <p><span className="text-muted-foreground">Languages.</span> {creator.languages.join(", ")}</p>
        <p><span className="text-muted-foreground">Formats.</span> {creator.contentFormats.join(", ")} · typical {metrics.averageVideoDurationSec}s</p>
        <p><span className="text-muted-foreground">Audience geography.</span> {metrics.audienceGeography.map((row) => `${row.country} ${row.percent}%`).join(", ")}</p>
        <p>
          <span className="text-muted-foreground">Recorded rate range.</span>{" "}
          {metrics.estimatedRateMin != null && metrics.rateCurrency
            ? `${formatMoney(metrics.estimatedRateMin, metrics.rateCurrency)}–${formatMoney(metrics.estimatedRateMax ?? metrics.estimatedRateMin, metrics.rateCurrency)}`
            : "Not recorded"}
        </p>
        <p><span className="text-muted-foreground">Content categories.</span> {creator.previousCategories.join(", ")}</p>
        <p><span className="text-muted-foreground">Last verified.</span> {formatDate(metrics.lastVerifiedAt)}</p>
        <p className="text-muted-foreground">{creator.internalNotes}</p>
      </section>
      {campaign?.link?.fit ? <Notice title="Why this creator">{campaign.link.fit.reason}</Notice> : null}
      <CreatorActions
        creatorId={creator.id}
        saved={profile.saved}
        campaignId={query.campaign}
        relationship={campaign?.link?.relationship ?? null}
        balance={credits.account?.balance ?? 0}
      />
      <Link href={query.campaign ? `/campaigns/${query.campaign}/creators` : "/creators"} className="text-sm underline">Back to creators</Link>
    </div>
  )
}
