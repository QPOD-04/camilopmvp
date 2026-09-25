import { notFound } from "next/navigation"
import { ArrowLeftIcon, DownloadIcon } from "lucide-react"
import { requireAdmin } from "@/lib/auth"
import { importDetail } from "@/lib/db/admin-creators"
import { NO_VALUE, showDateTime, showNumber, showText } from "@/lib/admin/display"
import { Notice, PageHeader, Panel } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Import detail" }

export default async function ImportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin()
  if (!admin) return null

  const { id } = await params
  const detail = await importDetail(id)
  if (!detail) notFound()

  const { record, issues } = detail
  const counts = [
    { label: "Rows in file", value: Number(record.total_rows ?? 0), tone: "" },
    { label: "Creators added", value: Number(record.created_count ?? 0), tone: "text-success-ink" },
    { label: "Creators updated", value: Number(record.updated_count ?? 0), tone: "text-info-ink" },
    { label: "Rows not imported", value: Number(record.invalid_count ?? 0), tone: "text-destructive-ink" },
  ]

  return (
    <div className="grid grid-cols-1 gap-8">
      <div>
        <Button nativeButton={false} variant="ghost" size="sm" render={<a href="/admin/creators/imports" />} data-icon="inline-start">
          <ArrowLeftIcon />
          Import History
        </Button>
      </div>

      <PageHeader
        eyebrow="Creator import"
        title={showText(record.filename as string)}
        description={`Imported by ${showText(record.uploaded_by_name as string)} on ${showDateTime(record.created_at as string)}.`}
        actions={
          issues.length ? (
            <Button
              nativeButton={false}
              variant="outline"
              render={<a href={`/api/admin/creators/imports/${id}/errors`} />}
              data-icon="inline-start"
            >
              <DownloadIcon />
              Download Error CSV
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {counts.map((count) => (
          <div key={count.label} className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-muted-foreground">{count.label}</p>
            <p className={`mt-1 text-2xl tabular-nums ${count.value > 0 ? count.tone : ""}`}>
              {showNumber(count.value)}
            </p>
          </div>
        ))}
      </div>

      {issues.length ? (
        <Panel>
          <h2 className="text-lg">Rows needing attention</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            These rows were reported when the file was processed. Rows described as imported without one platform
            did create or update a creator; the rest did not.
          </p>
          <div className="mt-4 overflow-x-auto rounded-xl border border-border">
            <Table className="min-w-[560px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Row</TableHead>
                  <TableHead>Creator</TableHead>
                  <TableHead>Problem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {issues.map((issue, index) => (
                  <TableRow key={`${issue.row_number}-${index}`}>
                    <TableCell className="tabular-nums text-muted-foreground">{String(issue.row_number ?? NO_VALUE)}</TableCell>
                    <TableCell>{showText(issue.creator_name as string)}</TableCell>
                    <TableCell className="text-muted-foreground">{showText(issue.problem as string)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Panel>
      ) : (
        <Notice tone="success" title="Every row imported">
          No row in this file was rejected.
        </Notice>
      )}
    </div>
  )
}
