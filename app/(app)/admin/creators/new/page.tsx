import { PageHeader } from "@/components/camilot/bits"
import { CreatorForm } from "@/components/camilot/admin-tools"

export const metadata = { title: "Add creator" }

export default function NewCreatorPage() {
  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <PageHeader eyebrow="Creator records" title="Add creator" />
      <CreatorForm />
    </div>
  )
}
