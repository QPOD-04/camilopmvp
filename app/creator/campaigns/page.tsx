import { requireCreatorReady } from "@/lib/auth"
import { EmptyState, PageHeader } from "@/components/camilot/bits"

export const metadata = { title: "Creator campaigns" }

export default async function CreatorCampaignsPage() {
  await requireCreatorReady()
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Campaigns" title="Campaigns" />
      <EmptyState title="No campaigns yet." body="Confirmed brand work will list here. Nothing is invented." />
    </div>
  )
}
