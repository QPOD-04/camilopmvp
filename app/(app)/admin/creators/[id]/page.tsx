import { notFound } from "next/navigation"
import { adminCreator } from "@/lib/db/queries"
import { PageHeader } from "@/components/camilot/bits"
import { CreatorForm } from "@/components/camilot/admin-tools"

export default async function EditCreatorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const creator = await adminCreator(id)
  if (!creator) notFound()
  return (
    <div className="mx-auto grid grid-cols-1 max-w-3xl gap-8">
      <PageHeader eyebrow="Creator records" title={`Edit ${creator.name}`} description={`@${creator.handle}`} />
      <CreatorForm creator={creator} />
    </div>
  )
}
