import { CreatorForm } from "@/components/cadence/admin-tools"

export const metadata = { title: "Add creator" }

export default function NewCreatorPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-4xl">Add creator</h1>
      <CreatorForm />
    </div>
  )
}
