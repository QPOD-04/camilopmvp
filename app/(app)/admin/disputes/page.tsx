import { requireAdmin } from "@/lib/auth"
import { listDisputes } from "@/lib/product/admin"
import { adminResolveDisputeAction } from "@/lib/actions/product"
import { EmptyState, PageHeader } from "@/components/camilot/bits"
import { ActionForm } from "@/components/camilot/product/forms"
import { Textarea } from "@/components/ui/textarea"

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
                <ActionForm
                  label="Resolve"
                  action={(form) => adminResolveDisputeAction(String(row.id), String(form.get("status") || "resolved") as "resolved" | "dismissed", form)}
                >
                  <select name="status" className="h-10 rounded-lg border border-border bg-surface px-3 text-sm">
                    <option value="resolved">Resolve</option>
                    <option value="dismissed">Dismiss</option>
                  </select>
                  <Textarea name="resolution" placeholder="Resolution" />
                </ActionForm>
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
