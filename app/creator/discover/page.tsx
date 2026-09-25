import { requireCreatorReady } from "@/lib/auth"
import { EmptyState, PageHeader } from "@/components/camilot/bits"

export const metadata = { title: "Discover" }

export default async function CreatorDiscoverPage() {
  await requireCreatorReady()
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Discover" title="Discover" />
      <EmptyState title="No campaign opportunities yet." body="Open briefs will appear here when brands publish them." />
    </div>
  )
}
