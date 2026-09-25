import { UploadIcon } from "lucide-react"
import { requireAdmin } from "@/lib/auth"
import { importHistory } from "@/lib/db/admin-creators"
import { showDateTime, showNumber, showText } from "@/lib/admin/display"
import { EmptyState, PageHeader } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Import History" }

export default async function ImportHistoryPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  const imports = await importHistory()

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Creators"
        title="Import History"
        description="Every creator CSV processed by the team, with the rows it added, updated and could not import."
        actions={
          <Button nativeButton={false} render={<a href="/admin/creators/import" />} data-icon="inline-start">
            <UploadIcon />
            Import Creators
          </Button>
        }
      />

      {imports.length ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <Table className="min-w-[860px]">
            <TableHeader>
              <TableRow>
                <TableHead>File</TableHead>
                <TableHead>Imported by</TableHead>
                <TableHead>When</TableHead>
                <TableHead className="text-right">Rows</TableHead>
                <TableHead className="text-right">Added</TableHead>
                <TableHead className="text-right">Updated</TableHead>
                <TableHead className="text-right">Not imported</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {imports.map((row) => {
                const id = String(row.id)
                const invalid = Number(row.invalid_count ?? 0)
                return (
                  <TableRow key={id}>
                    <TableCell className="font-medium">
                      <a className="underline decoration-border-strong underline-offset-4 hover:decoration-foreground" href={`/admin/creators/imports/${id}`}>
                        {showText(row.filename as string)}
                      </a>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{showText(row.uploaded_by_name as string)}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {showDateTime(row.created_at as string)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{showNumber(Number(row.total_rows ?? 0))}</TableCell>
                    <TableCell className="text-right tabular-nums text-success-ink">
                      {showNumber(Number(row.created_count ?? 0))}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-info-ink">
                      {showNumber(Number(row.updated_count ?? 0))}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {invalid ? <span className="text-destructive-ink">{showNumber(invalid)}</span> : showNumber(0)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.status === "completed" ? "success" : "warning"}>
                        {showText(row.status as string)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title="No imports yet"
          body="Once a creator CSV is processed it appears here with its row counts and any rows that could not be imported."
          action={
            <Button nativeButton={false} render={<a href="/admin/creators/import" />}>
              Import Creators
            </Button>
          }
        />
      )}
    </div>
  )
}
