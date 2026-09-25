import { ArrowRightIcon, SparklesIcon, UserPlusIcon } from "lucide-react"
import { requireBrandReady } from "@/lib/auth"
import { brandWorkspace } from "@/lib/db/brand-account"
import { formatDate } from "@/lib/format"
import { Divider, EmptyState, Eyebrow, Metric, MetricRail, MetricRailItem, PageHeader, Section } from "@/components/camilot/bits"
import { NotificationsFoundation } from "@/components/camilot/workspace-pages"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Brand dashboard" }

export default async function BrandDashboardPage() {
  const user = await requireBrandReady()
  const workspace = await brandWorkspace(user.id)
  const active = workspace.campaigns.filter((campaign) =>
    ["active", "recommendations_ready", "creator_sourcing"].includes(campaign.status)
  )
  const drafts = workspace.campaigns.filter((campaign) => ["draft", "strategy_ready"].includes(campaign.status))
  const activations = workspace.campaigns.reduce((sum, campaign) => sum + (campaign.status === "active" ? 1 : 0), 0)

  return (
    <div className="grid grid-cols-1 gap-10">
      <PageHeader
        eyebrow="Brand"
        title={workspace.draft.companyName || user.companyName || "Brand workspace"}
        description="Campaigns, creator discovery, and activations — when you are ready to brief one."
        actions={
          <Button nativeButton={false} render={<a href="/campaigns/new" />}>
            Create campaign
          </Button>
        }
      />

      <div className="overflow-hidden rounded-2xl bg-primary text-primary-foreground">
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <Eyebrow className="text-primary-foreground/55">
              Profile {workspace.completeness.percent}% complete
            </Eyebrow>
            <h2 className="mt-2.5 text-2xl text-primary-foreground">
              {workspace.completeness.percent < 80 ? "Finish the brand profile" : "Ready for a brief"}
            </h2>
            <p className="mt-2 max-w-xl text-sm text-primary-foreground/70">
              {workspace.completeness.percent < 80
                ? "A fuller profile helps the strategy later. Campaign details stay in campaign creation."
                : "Create a campaign when you have a product, a goal, and a budget."}
            </p>
          </div>
          <Button nativeButton={false} variant="brand" render={<a href="/brand/onboarding?edit=1" />} >
            Complete brand profile
            <ArrowRightIcon />
          </Button>
        </div>
      </div>

      <MetricRail columns={3}>
        <MetricRailItem>
          <Metric label="Active campaigns" value={active.length} hint="Live or sourcing" />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Draft campaigns" value={drafts.length} hint="Not launched" />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Campaigns marked active" value={activations} hint="No fabricated activations" />
        </MetricRailItem>
      </MetricRail>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <a href="/campaigns/new" className="rounded-xl border border-border p-5 hover:border-border-strong">
          <SparklesIcon className="size-4 text-subtle" />
          <p className="mt-3 font-medium">Create campaign</p>
          <p className="mt-1 text-sm text-muted-foreground">Opens the existing brief. Full execution is not in this release.</p>
        </a>
        <a href="/brand/discover" className="rounded-xl border border-border p-5 hover:border-border-strong">
          <UserPlusIcon className="size-4 text-subtle" />
          <p className="mt-3 font-medium">Discover creators</p>
          <p className="mt-1 text-sm text-muted-foreground">Matching and marketplace come next.</p>
        </a>
        <a href="/brand/settings" className="rounded-xl border border-border p-5 hover:border-border-strong">
          <p className="mt-7 font-medium">Account settings</p>
          <p className="mt-1 text-sm text-muted-foreground">Password, notifications, sign out.</p>
        </a>
      </div>

      {workspace.campaigns.length === 0 ? (
        <EmptyState
          icon={SparklesIcon}
          title="No campaigns yet."
          body="Nothing is invented here. When you create a campaign it will show as draft or active."
          action={
            <Button nativeButton={false} render={<a href="/campaigns/new" />}>
              Create campaign
            </Button>
          }
        />
      ) : (
        <Section eyebrow="Campaign activity" title="Recent campaigns">
          <ul>
            {workspace.campaigns.slice(0, 6).map((campaign) => (
              <li key={campaign.id} className="flex items-center justify-between gap-3 border-b border-border py-3.5">
                <div>
                  <p className="text-sm font-medium">{campaign.name}</p>
                  <p className="text-xs text-muted-foreground">Updated {formatDate(campaign.updatedAt)}</p>
                </div>
                <Badge variant="secondary">{campaign.status.replaceAll("_", " ")}</Badge>
              </li>
            ))}
          </ul>
          <Divider />
          <a href="/brand/campaigns" className="text-[0.8125rem] font-medium underline">
            All campaigns
          </a>
        </Section>
      )}

      <NotificationsFoundation />
    </div>
  )
}
