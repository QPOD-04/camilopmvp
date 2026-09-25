import { ArrowRightIcon, SparklesIcon, UserPlusIcon } from "lucide-react"
import { requireBrandReady } from "@/lib/auth"
import { brandWorkspace } from "@/lib/db/brand-account"
import { listBrandCampaigns } from "@/lib/product/campaigns"
import { listNotifications } from "@/lib/product/workflow"
import { affiliateBrandStats } from "@/lib/product/affiliate"
import { listBrandClippingJobs } from "@/lib/product/clipping"
import { lifecycleLabel } from "@/lib/product/states"
import { formatDate } from "@/lib/format"
import { Divider, EmptyState, Eyebrow, Metric, MetricRail, MetricRailItem, PageHeader, Section } from "@/components/camilot/bits"
import { NotificationsInbox } from "@/components/camilot/product/inbox"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Brand dashboard" }

export default async function BrandDashboardPage() {
  const user = await requireBrandReady()
  const [workspace, campaigns, notifications, affiliate, clipping] = await Promise.all([
    brandWorkspace(user.id),
    listBrandCampaigns(user.id),
    listNotifications(user.id),
    affiliateBrandStats(user.id),
    listBrandClippingJobs(user.id),
  ])
  const active = campaigns.filter((campaign) => !["draft", "completed", "cancelled", "archived"].includes(campaign.lifecycle))
  const drafts = campaigns.filter((campaign) => campaign.lifecycle === "draft" || campaign.lifecycle === "strategy_generated")
  const pendingApprovals = campaigns.filter((campaign) =>
    ["script_review", "raw_video_review", "final_video_review"].includes(campaign.lifecycle)
  )

  return (
    <div className="grid grid-cols-1 gap-10">
      <PageHeader
        eyebrow="Brand"
        title={workspace.draft.companyName || user.companyName || "Brand workspace"}
        description="Campaigns, creator discovery, affiliate, and clipping — from the records that exist."
        actions={
          <Button nativeButton={false} render={<a href="/brand/campaigns/new" />}>
            Create campaign
          </Button>
        }
      />

      <div className="overflow-hidden rounded-2xl bg-primary text-primary-foreground">
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <Eyebrow className="text-primary-foreground/55">Profile {workspace.completeness.percent}% complete</Eyebrow>
            <h2 className="mt-2.5 text-2xl text-primary-foreground">
              {workspace.completeness.percent < 80 ? "Finish the brand profile" : "Ready to run a campaign"}
            </h2>
            <p className="mt-2 max-w-xl text-sm text-primary-foreground/70">
              {workspace.completeness.percent < 80
                ? "A fuller profile helps the strategy later. Campaign details stay in campaign creation."
                : "Create a campaign when you have a product, a goal, and a budget."}
            </p>
          </div>
          <Button nativeButton={false} variant="brand" render={<a href="/brand/onboarding?edit=1" />}>
            Complete brand profile
            <ArrowRightIcon />
          </Button>
        </div>
      </div>

      <MetricRail columns={4}>
        <MetricRailItem>
          <Metric label="Active campaigns" value={active.length} hint="Not draft or closed" />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Drafts" value={drafts.length} hint="Still being planned" />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Pending approvals" value={pendingApprovals.length} hint="Content waiting on you" />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Affiliate conversions" value={affiliate.totals.conversions} hint="Recorded events only" />
        </MetricRailItem>
      </MetricRail>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <a href="/brand/campaigns/new" className="rounded-xl border border-border p-5 hover:border-border-strong">
          <SparklesIcon className="size-4 text-subtle" />
          <p className="mt-3 font-medium">Create campaign</p>
          <p className="mt-1 text-sm text-muted-foreground">Influencer, affiliate, or clipping with a real strategy step.</p>
        </a>
        <a href="/brand/creators" className="rounded-xl border border-border p-5 hover:border-border-strong">
          <UserPlusIcon className="size-4 text-subtle" />
          <p className="mt-3 font-medium">Discover creators</p>
          <p className="mt-1 text-sm text-muted-foreground">Public profiles only. Matching reasons, not invented scores.</p>
        </a>
        <a href="/brand/settings" className="rounded-xl border border-border p-5 hover:border-border-strong">
          <p className="mt-7 font-medium">Account settings</p>
          <p className="mt-1 text-sm text-muted-foreground">Password, notifications, sign out.</p>
        </a>
      </div>

      {campaigns.length === 0 ? (
        <EmptyState
          icon={SparklesIcon}
          title="No campaigns yet."
          body="Nothing is invented here. When you create a campaign it will show as draft or live."
          action={
            <Button nativeButton={false} render={<a href="/brand/campaigns/new" />}>
              Create campaign
            </Button>
          }
        />
      ) : (
        <Section eyebrow="Campaign activity" title="Recent campaigns">
          <ul>
            {campaigns.slice(0, 8).map((campaign) => (
              <li key={campaign.id} className="flex items-center justify-between gap-3 border-b border-border py-3.5">
                <div>
                  <a href={`/brand/campaigns/${campaign.id}`} className="text-sm font-medium hover:underline">
                    {campaign.name}
                  </a>
                  <p className="text-xs text-muted-foreground">Updated {formatDate(campaign.updatedAt)}</p>
                </div>
                <Badge variant="secondary">{lifecycleLabel(campaign.lifecycle)}</Badge>
              </li>
            ))}
          </ul>
          <Divider />
          <a href="/brand/campaigns" className="text-[0.8125rem] font-medium underline">
            All campaigns
          </a>
        </Section>
      )}

      <Section eyebrow="Affiliate" title="Recorded affiliate performance">
        {affiliate.totals.clicks || affiliate.totals.conversions ? (
          <p className="text-sm">
            {affiliate.totals.clicks} clicks · {affiliate.totals.conversions} conversions · payout {affiliate.totals.payout}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">No affiliate conversions yet.</p>
        )}
      </Section>

      <Section eyebrow="Clipping" title="Jobs">
        {clipping.jobs.length ? (
          <p className="text-sm">{clipping.jobs.length} jobs · {clipping.submissions.length} submissions</p>
        ) : (
          <p className="text-sm text-muted-foreground">No clipping jobs yet.</p>
        )}
      </Section>

      <NotificationsInbox rows={notifications} />
    </div>
  )
}
