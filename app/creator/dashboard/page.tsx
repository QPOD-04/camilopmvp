import { ArrowRightIcon, SparklesIcon } from "lucide-react"
import { requireCreatorReady } from "@/lib/auth"
import { creatorWorkspace } from "@/lib/db/creator-account"
import { EmptyState, Eyebrow, Metric, MetricRail, MetricRailItem, Notice, PageHeader, Section } from "@/components/camilot/bits"
import { NotificationsFoundation } from "@/components/camilot/workspace-pages"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Creator dashboard" }

export default async function CreatorDashboardPage() {
  const user = await requireCreatorReady()
  const workspace = await creatorWorkspace(user.id)
  const platforms = workspace.platforms
  const availability = workspace.availability
  const openTo =
    [
      availability?.available_for_brand_deals ? "Brand deals" : null,
      availability?.available_for_affiliate ? "Affiliate" : null,
      availability?.available_for_clipping ? "Clipping" : null,
    ].filter(Boolean) as string[]

  return (
    <div className="grid grid-cols-1 gap-10">
      <PageHeader
        eyebrow="Creator"
        title={workspace.draft.fullName || user.name || "Your workspace"}
        description="Opportunities, applications, and earnings will live here. Nothing is fabricated."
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

      <MetricRail columns={3}>
        <MetricRailItem>
          <Metric
            label="Profile status"
            value={user.onboardingComplete ? "Active" : "Onboarding"}
            hint={workspace.linkStatus === "linked" ? "Connected to an existing creator record" : "Account created with this signup"}
          />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Connected platforms" value={platforms.length || "—"} hint={platforms.map((row) => row.platform).join(", ") || "None yet"} />
        </MetricRailItem>
        <MetricRailItem>
          <Metric label="Availability" value={openTo.length || "—"} hint={openTo.join(" · ") || "Not set"} />
        </MetricRailItem>
      </MetricRail>

      <Section eyebrow="Opportunities" title="Campaign invitations">
        <EmptyState
          icon={SparklesIcon}
          title="No campaign opportunities yet."
          body="When a brand shortlists or invites you, it will show here. Complete your profile to become eligible for campaigns."
        />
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

      <Section eyebrow="Recent activity" title="What changed">
        <p className="text-sm text-muted-foreground">No applications or campaign activity yet.</p>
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

      <NotificationsFoundation />
    </div>
  )
}
