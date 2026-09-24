import { InboxIcon } from "lucide-react"
import { adminRequests } from "@/lib/db/queries"
import { formatDate, formatMoney } from "@/lib/format"
import { DataList, EmptyState, Eyebrow, PageHeader } from "@/components/camilot/bits"
import { NoteForm, RequestStatusForm } from "@/components/camilot/admin-tools"

export const metadata = { title: "Managed requests" }

export default async function RequestsPage() {
  const rows = await adminRequests()
  if (!rows.length) {
    return (
      <div className="grid grid-cols-1 gap-8">
        <PageHeader eyebrow="Operations" title="Managed requests" />
        <EmptyState
          icon={InboxIcon}
          title="No specialist requests yet"
          body="When a brand asks for a managed campaign, the handover brief lands here."
        />
      </div>
    )
  }
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Operations"
        title="Managed requests"
        description={`${rows.length} handover brief${rows.length === 1 ? "" : "s"}.`}
      />
      <div className="grid grid-cols-1 gap-4">
        {rows.map((row) => (
          <article key={row.request.id} className="grid grid-cols-1 gap-5 rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-base font-medium">{row.request.name}</p>
                <p className="text-[0.8125rem] text-muted-foreground">{row.request.email}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatDate(row.request.createdAt)}
                  {row.user?.companyName ? ` · ${row.user.companyName}` : ""}
                </p>
              </div>
              <RequestStatusForm requestId={row.request.id} status={row.request.status} />
            </div>

            <DataList
              columns={2}
              items={[
                {
                  label: "Campaign",
                  value: row.campaign ? (
                    <a className="hover:underline" href={`/admin/campaigns/${row.campaign.id}`}>
                      {row.campaign.name}
                    </a>
                  ) : (
                    "Campaign removed"
                  ),
                },
                { label: "Budget", value: formatMoney(row.request.budget, row.request.currency) },
                { label: "Creators", value: row.request.creatorCount },
                { label: "Deadline", value: row.request.deadline },
              ]}
            />

            <div>
              <Eyebrow>Requirements</Eyebrow>
              <p className="mt-2 text-[0.8125rem] leading-6">
                {row.request.requirements || "No extra requirements."}
              </p>
              {row.request.notes ? (
                <p className="mt-2 text-[0.8125rem] leading-6 text-muted-foreground">{row.request.notes}</p>
              ) : null}
            </div>

            {row.notes.length ? (
              <div>
                <Eyebrow>Operator notes</Eyebrow>
                <ul className="mt-2 grid grid-cols-1 gap-2">
                  {row.notes.map((note) => (
                    <li key={note.id} className="text-[0.8125rem] leading-6 text-muted-foreground">
                      {note.body}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="border-t border-border pt-4">
              <NoteForm targetType="request" targetId={row.request.id} />
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
