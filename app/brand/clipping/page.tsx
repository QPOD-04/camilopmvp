import { requireBrandReady } from "@/lib/auth"
import { EmptyState, PageHeader } from "@/components/camilot/bits"

export const metadata = { title: "Clipping" }

export default async function BrandClippingPage() {
  await requireBrandReady()
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Clipping" title="Clipping" />
      <EmptyState title="Clipping is not available yet." body="This section is reserved for clipping campaigns." />
    </div>
  )
}
