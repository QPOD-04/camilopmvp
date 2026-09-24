import { notFound } from "next/navigation"
import { adminCreator } from "@/lib/db/queries"
import { CreatorForm } from "@/components/camilot/admin-tools"

export default async function EditCreatorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const creator = await adminCreator(id)
  if (!creator) notFound()
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-4xl">Edit {creator.name}</h1>
      <CreatorForm creator={creator} />
    </div>
  )
}
