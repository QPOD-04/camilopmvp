import { requireAdmin } from "@/lib/auth"
import { listPayouts } from "@/lib/product/admin"
import { EmptyState, Notice, PageHeader } from "@/components/camilot/bits"
import { UpdatePayoutForm } from "@/components/camilot/product/admin-actions"

export const metadata = { title: "Payouts" }

export default async function AdminPayoutsPage() {
  const admin = await requireAdmin()
  if (!admin) return null
  const rows = await listPayouts()
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Finance" title="Payout ledger" description="Internal ledger only. Marking paid does not transfer money." />
      <Notice tone="warning">
        No payment provider is configured. Status changes are audit records. A reference is required to mark a payout paid.
      </Notice>
      {rows.length === 0 ? (
        <EmptyState title="No payouts yet." body="Affiliate conversions and approved clips create owed ledger rows." />
      ) : (
        <ul className="grid gap-4">
          {rows.map((row) => (
            <li key={String(row.id)} className="rounded-xl border border-border p-4">
              <p className="font-medium">
                {String(row.amount)} {String(row.currency)} · {String(row.status)} · {String(row.source_type)}
              </p>
              <p className="text-sm text-muted-foreground">{String(row.reference || "No reference")}</p>
              <UpdatePayoutForm payoutId={String(row.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
