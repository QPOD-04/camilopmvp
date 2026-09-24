import {
  ArrowRightIcon,
  CoinsIcon,
  HeadsetIcon,
  SparklesIcon,
  UsersRoundIcon,
} from "lucide-react"
import { requireUser } from "@/lib/auth"
import { APP_PROMISE, CREDITS_PER_CREATOR, goalLabel } from "@/lib/domain/constants"
import { dashboardData } from "@/lib/db/queries"
import { daysUntil, formatDate, formatMoney } from "@/lib/format"
import type { Campaign } from "@/lib/domain/types"
import {
  Divider,
  EmptyState,
  Eyebrow,
  Metric,
  MetricRail,
  MetricRailItem,
  Notice,
  PageHeader,
  Section,
} from "@/components/camilot/bits"
import {
  CampaignProgress,
  campaignHref,
  campaignNextStep,
  statusLabel,
  statusVariant,
} from "@/components/camilot/campaign-meta"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Dashboard" }

function CampaignRow({ campaign }: { campaign: Campaign }) {
  const next = campaignNextStep(campaign)
  return (
    <a
      href={campaignHref(campaign)}
      className="group grid grid-cols-1 gap-4 rounded-xl border border-border bg-card p-5 transition-[border-color,box-shadow] duration-150 hover:border-border-strong hover:shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-medium">{campaign.name}</p>
          <p className="mt-1 text-[0.8125rem] text-muted-foreground">
            {campaign.primaryGoal ? goalLabel(campaign.primaryGoal) : "Goal not set"}
            {campaign.budget ? ` · ${formatMoney(campaign.budget, campaign.currency)}` : ""}
            {campaign.audience.country ? ` · ${campaign.audience.country}` : ""}
          </p>
        </div>
        <Badge variant={statusVariant(campaign.status)}>{statusLabel(campaign.status)}</Badge>
      </div>
      <CampaignProgress status={campaign.status} labels />
      <div className="flex items-center gap-1.5 text-[0.8125rem] font-medium text-foreground">
        {next.label}
        <ArrowRightIcon className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
      </div>
    </a>
  )
}

export default async function DashboardPage() {
  const user = await requireUser()
  const data = await dashboardData(user.id)

  const active = data.campaigns.filter(
    (campaign) =>
      campaign.status === "active" ||
      campaign.status === "recommendations_ready" ||
      campaign.status === "creator_sourcing"
  )
  const drafts = data.campaigns.filter(
    (campaign) => campaign.status === "draft" || campaign.status === "strategy_ready"
  )
  const credits = data.credits
  const creatorsLeft = Math.floor((credits?.balance ?? 0) / CREDITS_PER_CREATOR)

  // The focus card is chosen from real state, not a guess: onboarding first, then
  // the campaign furthest along that still needs the brand to do something.
  const focusCampaign =
    active.find((campaign) => campaign.status === "recommendations_ready") ??
    drafts.find((campaign) => campaign.status === "strategy_ready") ??
    drafts[0] ??
    active[0] ??
    null
  const focus = !data.brand
    ? {
        eyebrow: "Start here",
        title: "Tell us about the brand",
        body: "Camilot reads your product before it writes anything. Paste a site, upload a deck, or describe it.",
        href: "/onboarding",
        cta: "Finish onboarding",
      }
    : !focusCampaign
      ? {
          eyebrow: "Next step",
          title: "Brief your first campaign",
          body: APP_PROMISE,
          href: "/campaigns/new",
          cta: "Create campaign",
        }
      : {
          eyebrow: "Next step",
          title: campaignNextStep(focusCampaign).label,
          body: `${focusCampaign.name} · ${statusLabel(focusCampaign.status)}`,
          href: campaignNextStep(focusCampaign).href,
          cta: "Continue",
        }

  const activity = [
    ...data.campaigns.map((campaign) => ({
      at: campaign.updatedAt,
      title: campaign.name,
      detail: statusLabel(campaign.status),
      href: campaignHref(campaign),
    })),
    ...data.requests.map((request) => ({
      at: request.createdAt,
      title: "Specialist request",
      detail: `${request.status} · ${request.creatorCount} creators`,
      href: `/campaigns/${request.campaignId}`,
    })),
  ]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 6)

  return (
    <div className="grid grid-cols-1 gap-10">
      <PageHeader
        eyebrow="Dashboard"
        title={`Good to see you, ${user.name.split(" ")[0]}`}
        description={APP_PROMISE}
        actions={
          <Button nativeButton={false} render={<a href={data.brand ? "/campaigns/new" : "/onboarding"} />}>
            Create campaign
          </Button>
        }
      />

      {!data.brand ? (
        <Notice tone="warning" title="Brand profile still open">
          Add the product before the first campaign.{" "}
          <a className="underline" href="/onboarding">
            Finish onboarding
          </a>
        </Notice>
      ) : null}

      {/* Focus: one clear recommended action, given weight instead of a card grid. */}
      <div className="overflow-hidden rounded-2xl bg-primary text-primary-foreground">
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="min-w-0">
            <Eyebrow className="text-primary-foreground/55">{focus.eyebrow}</Eyebrow>
            <h2 className="mt-2.5 text-2xl leading-tight text-primary-foreground sm:text-[1.75rem]">
              {focus.title}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-primary-foreground/70">{focus.body}</p>
          </div>
          <Button
            nativeButton={false}
            variant="brand"
            size="lg"
            className="shrink-0"
            render={<a href={focus.href} />}
          >
            {focus.cta}
            <ArrowRightIcon />
          </Button>
        </div>
      </div>

      <MetricRail columns={3}>
        <MetricRailItem>
          <Metric
            icon={CoinsIcon}
            label="Credits left"
            value={credits?.balance ?? 0}
            hint={
              credits
                ? `${creatorsLeft} activation${creatorsLeft === 1 ? "" : "s"} · resets in ${daysUntil(credits.cycleEnd)}d`
                : "No credit account"
            }
          />
        </MetricRailItem>
        <MetricRailItem>
          <Metric
            icon={UsersRoundIcon}
            label="Creators activated"
            value={data.activeCreatorCount}
            hint="Across every campaign"
          />
        </MetricRailItem>
        <MetricRailItem>
          <Metric
            icon={HeadsetIcon}
            label="Specialist requests"
            value={data.requests.length}
            hint={data.requests[0] ? `Latest: ${data.requests[0].status}` : "None yet"}
          />
        </MetricRailItem>
      </MetricRail>

      {data.campaigns.length === 0 ? (
        <EmptyState
          icon={SparklesIcon}
          title="No campaigns yet"
          body="Start with the product, the goal, and the budget. Camilot writes the influencer plan before you look at a single creator."
          action={
            <Button nativeButton={false} render={<a href={data.brand ? "/campaigns/new" : "/onboarding"} />}>
              Create campaign
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-12">
          <div className="grid grid-cols-1 gap-10">
            <Section
              eyebrow="In motion"
              title={`${active.length} active campaign${active.length === 1 ? "" : "s"}`}
              description={
                active.length === 0
                  ? "Nothing is live yet. Generate a strategy to move a draft forward."
                  : undefined
              }
            >
              {active.length ? (
                <div className="grid grid-cols-1 gap-3">
                  {active.map((campaign) => (
                    <CampaignRow key={campaign.id} campaign={campaign} />
                  ))}
                </div>
              ) : null}
            </Section>

            {drafts.length ? (
              <Section eyebrow="Drafts and plans" title="Waiting on you">
                <ul className="grid grid-cols-1">
                  {drafts.map((campaign) => (
                    <li key={campaign.id} className="border-b border-border last:border-b-0">
                      <a
                        href={campaignHref(campaign)}
                        className="group flex items-center gap-4 py-3.5 transition-colors duration-150 hover:text-foreground"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{campaign.name}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {statusLabel(campaign.status)} · updated {formatDate(campaign.updatedAt)}
                          </span>
                        </span>
                        <ArrowRightIcon className="size-4 shrink-0 text-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground" />
                      </a>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}
          </div>

          <Section eyebrow="Recent activity" title="What changed">
            <ol className="grid grid-cols-1">
              {activity.map((item, index) => (
                <li key={`${item.href}-${index}`} className="border-b border-border last:border-b-0">
                  <a href={item.href} className="grid grid-cols-1 gap-1 py-3.5">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[0.8125rem] font-medium">{item.title}</span>
                      <span className="shrink-0 text-xs text-subtle">{formatDate(item.at)}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{item.detail}</span>
                  </a>
                </li>
              ))}
            </ol>
            <Divider />
            <a href="/campaigns" className="text-[0.8125rem] font-medium underline decoration-border-strong underline-offset-4 hover:decoration-foreground">
              All campaigns
            </a>
          </Section>
        </div>
      )}
    </div>
  )
}
