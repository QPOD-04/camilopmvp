import { requireAdmin } from "@/lib/auth"
import { listDisputes } from "@/lib/product/admin"
import { EmptyState, PageHeader } from "@/components/camilot/bits"
import { ResolveDisputeForm } from "@/components/camilot/product/admin-actions"

export const metadata = { title: "Disputes" }

export default async function AdminDisputesPage() {
  const admin = await requireAdmin()
  if (!admin) return null
  const rows = await listDisputes()
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Operations" title="Disputes" />
      {rows.length === 0 ? (
        <EmptyState title="No disputes yet." body="Brand and creator disputes appear here for resolution." />
      ) : (
        <ul className="grid gap-4">
          {rows.map((row) => (
            <li key={String(row.id)} className="rounded-xl border border-border p-4">
              <p className="font-medium">{String(row.reason)}</p>
              <p className="text-sm text-muted-foreground">
                {String(row.status)} · {String(row.subject_type)} {String(row.subject_id)}
              </p>
              {row.status === "open" || row.status === "reviewing" ? (
                <ResolveDisputeForm disputeId={String(row.id)} />
              ) : (
                <p className="text-sm">{String(row.resolution || "")}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
