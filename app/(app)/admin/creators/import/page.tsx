import { CREATOR_CSV_TEMPLATE } from "@/lib/creators/csv"
import { ImportForm } from "@/components/cadence/admin-tools"

export const metadata = { title: "Import creators" }

export default function ImportPage() {
  return (
    <div className="mx-auto grid max-w-xl gap-4">
      <h1 className="text-4xl">Import creators</h1>
      <p className="text-sm text-muted-foreground">Matching handle and platform updates the existing record. Demo rows should set isDemo to true.</p>
      <a className="text-sm underline" href={`data:text/csv;charset=utf-8,${encodeURIComponent(CREATOR_CSV_TEMPLATE)}`} download="cadence-creators-template.csv">Download CSV template</a>
      <ImportForm />
    </div>
  )
}
