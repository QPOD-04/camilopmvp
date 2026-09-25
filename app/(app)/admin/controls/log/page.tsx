import { requireAdmin } from "@/lib/auth"
import { adminEvents } from "@/lib/db/admin-modules"
import { NO_VALUE, showDateTime, showText } from "@/lib/admin/display"
import { EmptyState, Notice, PageHeader } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Admin log" }

const ACTION_LABEL: Record<string, string> = {
  creator_import: "Creator CSV import",
}

/** Renders the detail JSON as readable pairs rather than dumping raw JSON at the operator. */
function detailText(detail: Record<string, unknown>): string {
  const entries = Object.entries(detail).filter(([, value]) => value !== null && value !== undefined)
  if (!entries.length) return NO_VALUE
  return entries
    .map(([key, value]) => `${key.replace(/_/g, " ")}: ${Array.isArray(value) ? value.join(", ") : String(value)}`)
    .join(" · ")
}

export default async function AdminLogPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  const events = await adminEvents()

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Governance"
        title="Admin log"
        description="Actions operators took that changed shared data, newest first."
      />

      {events.length ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <Table className="min-w-[800px]">
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Operator</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Detail</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.map((event) => (
                <TableRow key={event.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {showDateTime(event.createdAt)}
                  </TableCell>
                  <TableCell>{showText(event.actorName)}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{ACTION_LABEL[event.action] ?? showText(event.action)}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {event.targetType ? `${event.targetType} ${event.targetId}` : NO_VALUE}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{detailText(event.detail)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title="No admin actions recorded"
          body="Creator imports are logged here as they run. Other admin actions start appearing once the controls that perform them are built."
        />
      )}

      <Notice tone="info" title="Coverage today">
        Creator CSV imports are the only action currently written to this log. Credit adjustments, plan changes and
        impersonation will write here as those controls are built.
      </Notice>
    </div>
  )
}
