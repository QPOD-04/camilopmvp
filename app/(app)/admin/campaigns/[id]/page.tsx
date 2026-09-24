import { notFound } from "next/navigation"
import { requireAdmin } from "@/lib/auth"
import { adminCreators, adminNotesFor, campaignDetail } from "@/lib/db/queries"
import { goalLabel } from "@/lib/domain/constants"
import { formatMoney } from "@/lib/format"
import { AssignCreator, NoteForm, PublishButton } from "@/components/camilot/admin-tools"

export default async function AdminCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const admin = await requireAdmin()
  if (!admin) return null
  const [detail, notes, creators] = await Promise.all([
    campaignDetail(admin.id, id, true),
    adminNotesFor("campaign", id),
    adminCreators(),
  ])
  if (!detail) notFound()
  const held = detail.directory.filter((row) => row.link?.visibility === "held")
  return (
    <div className="grid gap-6">
      <div>
        <p className="text-sm text-muted-foreground">{detail.owner?.name} · {detail.owner?.email}</p>
        <h1 className="text-4xl">{detail.campaign.name}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {detail.campaign.status.replaceAll("_", " ")} · {goalLabel(detail.campaign.primaryGoal)} · {detail.campaign.budget ? formatMoney(detail.campaign.budget, detail.campaign.currency) : "No budget"}
        </p>
      </div>
      {detail.campaign.strategy ? (
        <section className="rounded-2xl border border-border bg-card p-4 text-sm leading-6">
          <p>{detail.campaign.strategy.campaignSummary.countDecision}</p>
          <p className="mt-2 text-muted-foreground">{detail.campaign.strategy.rationale[0]}</p>
        </section>
      ) : <p className="text-sm text-muted-foreground">No strategy generated yet.</p>}
      <section className="grid gap-3">
        <h2 className="text-2xl">Sourcing</h2>
        <p className="text-sm text-muted-foreground">{held.length} creators are assigned but not published. {detail.heldCount} held in total.</p>
        <ul className="grid gap-1 text-sm">
          {detail.directory.filter((row) => row.link).map((row) => (
            <li key={row.creator.id}>{row.creator.name} · {row.link?.relationship} · {row.link?.visibility} · fit {row.fit.overall}</li>
          ))}
        </ul>
        <AssignCreator campaignId={detail.campaign.id} creators={creators.map((creator) => ({ id: creator.id, name: creator.name, handle: creator.handle, niche: creator.niche, country: creator.country }))} />
        <PublishButton campaignId={detail.campaign.id} />
      </section>
      <section className="grid gap-3">
        <h2 className="text-2xl">Notes</h2>
        {notes.map((note) => <p key={note.id} className="text-sm">{note.body}</p>)}
        <NoteForm targetType="campaign" targetId={detail.campaign.id} />
      </section>
    </div>
  )
}
