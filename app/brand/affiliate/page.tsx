import { requireBrandReady } from "@/lib/auth"
import { EmptyState, PageHeader } from "@/components/camilot/bits"

export const metadata = { title: "Affiliate" }

export default async function BrandAffiliatePage() {
  await requireBrandReady()
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Affiliate" title="Affiliate" />
      <EmptyState title="Affiliate campaigns are not available yet." body="This section is reserved for affiliate execution." />
    </div>
  )
}
