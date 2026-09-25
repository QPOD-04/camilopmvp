import { DownloadIcon, HistoryIcon } from "lucide-react"
import { requireAdmin } from "@/lib/auth"
import { CSV_GROUPS } from "@/lib/creators/import-schema"
import { PageHeader, Panel } from "@/components/camilot/bits"
import { CreatorImportWorkflow } from "@/components/camilot/admin/creator-import"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Import Creators" }

export default async function ImportCreatorsPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Creators"
        title="Import Creators"
        description="Bulk-add or update creators from a CSV export. Existing creators are matched and updated rather than duplicated."
        actions={
          <>
            <Button nativeButton={false} variant="outline" render={<a href="/admin/creators/imports" />} data-icon="inline-start">
              <HistoryIcon />
              Import History
            </Button>
            <Button nativeButton={false} render={<a href="/api/admin/creators/template" />} data-icon="inline-start">
              <DownloadIcon />
              Download CSV Template
            </Button>
          </>
        }
      />

      <Panel>
        <h2 className="text-lg">What the CSV needs</h2>
        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
          Only two things are required for a row to import: the creator&rsquo;s <strong>full name</strong>, and at
          least one social platform with <strong>both a channel name and a URL</strong>. Everything else is
          optional. Missing optional information will be preserved as unavailable and displayed as --. Creators
          will not be discarded because optional fields are missing.
        </p>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Duplicates are resolved on creator code first, then email, then platform and channel name, so
          re-importing an enriched sheet updates the same creator. Blank cells in an update leave the existing
          value untouched, and a row that names an existing creator by code or email does not have to restate
          channel details it is not changing.
        </p>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CSV_GROUPS.map((group) => (
            <div key={group.id} className="rounded-xl border border-border bg-surface-sunken p-3.5">
              <p className="text-[0.8125rem] font-medium">{group.title}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {group.fields.map((field) => field.column).join(", ")}
              </p>
            </div>
          ))}
        </div>
      </Panel>

      <CreatorImportWorkflow />
    </div>
  )
}
