import { ArrowRightIcon, SparklesIcon } from "lucide-react"
import { requireCreatorReady } from "@/lib/auth"
import { creatorWorkspace } from "@/lib/db/creator-account"
import { listNotifications, listOpenCampaigns } from "@/lib/product/workflow"
import { affiliateCreatorStats } from "@/lib/product/affiliate"
import { listCreatorClipping } from "@/lib/product/clipping"
import { EmptyState, Eyebrow, Metric, MetricRail, MetricRailItem, Notice, PageHeader, Section } from "@/components/camilot/bits"
import { NotificationsInbox } from "@/components/camilot/product/inbox"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Creator dashboard" }

export default async function CreatorDashboardPage() {
  const user = await requireCreatorReady()
  const [workspace, opportunities, notifications, affiliate, clipping] = await Promise.all([
    creatorWorkspace(user.id),
    listOpenCampaigns(user.id).catch(() => []),
    listNotifications(user.id),
    affiliateCreatorStats(user.id),
    listCreatorClipping(user.id).catch(() => ({ open: [], applications: [], submissions: [], payouts: [] })),
  ])
  const platforms = workspace.platforms
  const pendingInvites = opportunities.filter((row) => row.invitation && String((row.invitation as { status?: string }).status) === "invited")

  return (
    <div className="grid grid-cols-1 gap-10">
      <PageHeader
        eyebrow="Creator"
        title={workspace.draft.fullName || user.name || "Your workspace"}
        description="Opportunities, applications, content, and earnings from records that exist."
        actions={
          <Button nativeButton={false} render={<a href="/creator/profile" />}>
            Edit profile
          </Button>
        }
      />

      {workspace.linkStatus === "ambiguous" ? (
        <Notice tone="warning" title="Profile linking needs an admin">
          More than one imported creator used this email. Your answers are saved. Camilot will not merge the records.
        </Notice>
      ) : null}

      <div className="overflow-hidden rounded-2xl bg-primary text-primary-foreground">
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <Eyebrow className="text-primary-foreground/55">Profile {workspace.completeness.percent}% complete</Eyebrow>
            <h2 className="mt-2.5 text-2xl text-primary-foreground">
              {platforms.length === 0
                ? "Complete your profile to become eligible for campaigns."
                : workspace.completeness.percent < 70
                  ? "A few profile sections are still open"
                  : "Profile is in good shape"}
            </h2>
            <p className="mt-2 max-w-xl text-sm text-primary-foreground/70">
              At least one social platform is required before campaign activation. Metrics stay empty until they are
              supplied or imported.
            </p>
          </div>
          <Button nativeButton={false} variant="brand" render={<a href="/creator/onboarding?edit=1" />}>
            Update profile
            <ArrowRightIcon />
          </Button>
        </div>
      </div>

      <MetricRail columns={4}>
        <MetricRailItem>
          <Metric label="Open opportunities" value={opportunities.length} hint="Visible campaigns" />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Invitations" value={pendingInvites.length} hint="Waiting on you" />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Affiliate earnings" value={affiliate.earnings || "—"} hint="From recorded conversions" />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Clipping jobs" value={clipping.applications.length} hint="Your applications" />
        </MetricRailItem>
      </MetricRail>

      <Section eyebrow="Opportunities" title="Campaign invitations">
        {pendingInvites.length === 0 ? (
          <EmptyState
            icon={SparklesIcon}
            title="No campaign opportunities yet."
            body="When a brand shortlists or invites you, it will show here. Complete your profile to become eligible for campaigns."
          />
        ) : (
          <ul>
            {pendingInvites.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 border-b border-border py-3">
                <a href={`/creator/campaigns/${row.id}`} className="text-sm font-medium hover:underline">
                  {row.name}
                </a>
                <Badge>Invited</Badge>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section eyebrow="Profile gaps" title="Still useful to add">
        <ul className="grid grid-cols-1 gap-2">
          {workspace.completeness.sections
            .filter((section) => section.missing.length)
            .map((section) => (
              <li key={section.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border py-3">
                <span className="text-sm font-medium">{section.label}</span>
                <span className="text-xs text-muted-foreground">{section.missing.join(", ")}</span>
              </li>
            ))}
        </ul>
      </Section>

      <Section eyebrow="Performance" title="Summary">
        {workspace.performance && workspace.performance.records > 0 ? (
          <div className="flex flex-wrap gap-3">
            <Badge variant="secondary">{workspace.performance.records} records</Badge>
            <Badge variant="secondary">{workspace.performance.campaigns} campaigns</Badge>
          </div>
        ) : (
          <EmptyState title="No performance data yet." body="Figures appear only after real campaign snapshots exist." />
        )}
      </Section>

      <NotificationsInbox rows={notifications} />
    </div>
  )
}
