import { requireBrandReady } from "@/lib/auth"
import { EmptyState, PageHeader } from "@/components/camilot/bits"

export const metadata = { title: "Discover creators" }

export default async function BrandDiscoverPage() {
  await requireBrandReady()
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Discover" title="Discover creators" description="AI matching is not built yet." />
      <EmptyState title="Creator matching is next." body="This workspace will recommend creators against a brief. Nothing is listed here yet so it is not mistaken for a marketplace." />
    </div>
  )
}
