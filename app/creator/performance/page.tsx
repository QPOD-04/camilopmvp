import { requireCreatorReady } from "@/lib/auth"
import { creatorWorkspace } from "@/lib/db/creator-account"
import { EmptyState, PageHeader, Section } from "@/components/camilot/bits"

export const metadata = { title: "Creator performance" }

export default async function CreatorPerformancePage() {
  const user = await requireCreatorReady()
  const workspace = await creatorWorkspace(user.id)
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Performance" title="Performance" description="Only snapshots that already exist." />
      {workspace.performance && workspace.performance.records > 0 ? (
        <Section title={`${workspace.performance.records} records`}>
          <p className="text-sm text-muted-foreground">
            {workspace.performance.campaigns} campaign{workspace.performance.campaigns === 1 ? "" : "s"} with stored snapshots.
          </p>
        </Section>
      ) : (
        <EmptyState title="No performance data yet." body="This view stays empty until a campaign records a snapshot." />
      )}
    </div>
  )
}
