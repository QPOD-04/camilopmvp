import { requireBrandReady } from "@/lib/auth"
import { EmptyState, PageHeader } from "@/components/camilot/bits"

export const metadata = { title: "Brand analytics" }

export default async function BrandAnalyticsPage() {
  await requireBrandReady()
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Analytics" title="Analytics" />
      <EmptyState title="No performance data yet." body="Analytics will use real campaign results only." />
    </div>
  )
}
