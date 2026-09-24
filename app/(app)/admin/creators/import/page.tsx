import { DownloadIcon } from "lucide-react"
import { CREATOR_CSV_TEMPLATE } from "@/lib/creators/csv"
import { PageHeader } from "@/components/camilot/bits"
import { ImportForm } from "@/components/camilot/admin-tools"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Import creators" }

export default function ImportPage() {
  return (
    <div className="mx-auto grid grid-cols-1 max-w-xl gap-8">
      <PageHeader
        eyebrow="Creator records"
        title="Import creators"
        description="Matching handle and platform updates the existing record. Demo rows should set isDemo to true."
        actions={
          <Button
            nativeButton={false}
            variant="outline"
            render={
              <a
                href={`data:text/csv;charset=utf-8,${encodeURIComponent(CREATOR_CSV_TEMPLATE)}`}
                download="camilot-creators-template.csv"
              />
            }
          >
            <DownloadIcon />
            CSV template
          </Button>
        }
      />
      <ImportForm />
    </div>
  )
}
