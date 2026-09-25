import { requireCreatorReady } from "@/lib/auth"
import { EmptyState, PageHeader } from "@/components/camilot/bits"

export const metadata = { title: "Applications" }

export default async function CreatorApplicationsPage() {
  await requireCreatorReady()
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Applications" title="Applications" />
      <EmptyState title="No applications yet." body="Applications and invitations are not open in this release." />
    </div>
  )
}
