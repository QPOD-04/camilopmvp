import Link from "next/link"
import { adminRequests } from "@/lib/db/queries"
import { formatDate, formatMoney } from "@/lib/format"
import { NoteForm, RequestStatusForm } from "@/components/cadence/admin-tools"

export const metadata = { title: "Managed requests" }

export default async function RequestsPage() {
  const rows = await adminRequests()
  if (!rows.length) return <div><h1 className="text-4xl">Managed requests</h1><p className="mt-3 text-sm text-muted-foreground">No specialist requests yet.</p></div>
  return (
    <div className="grid gap-4">
      <h1 className="text-4xl">Managed requests</h1>
      {rows.map((row) => (
        <article key={row.request.id} className="grid gap-3 rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-lg">{row.request.name} · {row.request.email}</p>
              <p className="text-sm text-muted-foreground">
                {row.campaign ? <Link className="underline" href={`/admin/campaigns/${row.campaign.id}`}>{row.campaign.name}</Link> : "Campaign removed"}
                {" · "}{formatMoney(row.request.budget, row.request.currency)} · {row.request.creatorCount} creators · deadline {row.request.deadline}
              </p>
              <p className="mt-2 text-sm">{row.request.requirements || "No extra requirements."}</p>
              <p className="text-sm text-muted-foreground">{row.request.notes}</p>
              <p className="text-xs text-muted-foreground">{formatDate(row.request.createdAt)} · {row.user?.companyName}</p>
            </div>
            <RequestStatusForm requestId={row.request.id} status={row.request.status} />
          </div>
          {row.notes.map((note) => <p key={note.id} className="text-sm text-muted-foreground">{note.body}</p>)}
          <NoteForm targetType="request" targetId={row.request.id} />
        </article>
      ))}
    </div>
  )
}
