import { notFound } from "next/navigation"
import { ArrowLeftIcon } from "lucide-react"
import { adminCreator } from "@/lib/db/queries"
import { PageHeader } from "@/components/camilot/bits"
import { CreatorForm } from "@/components/camilot/admin-tools"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Edit creator" }

export default async function EditCreatorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const creator = await adminCreator(id)
  if (!creator) notFound()
  return (
    <div className="mx-auto grid grid-cols-1 max-w-3xl gap-8">
      <div>
        <Button
          nativeButton={false}
          variant="ghost"
          size="sm"
          render={<a href={`/admin/creators/${id}`} />}
          data-icon="inline-start"
        >
          <ArrowLeftIcon />
          Creator profile
        </Button>
      </div>
      <PageHeader eyebrow="Creator records" title={`Edit ${creator.name}`} description={`@${creator.handle}`} />
      <CreatorForm creator={creator} />
    </div>
  )
}
