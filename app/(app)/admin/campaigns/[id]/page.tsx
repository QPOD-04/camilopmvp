import { notFound } from "next/navigation"
import { requireAdmin } from "@/lib/auth"
import { adminCreators, adminNotesFor, campaignDetail } from "@/lib/db/queries"
import { goalLabel } from "@/lib/domain/constants"
import { formatMoney } from "@/lib/format"
import { AssignCreator, NoteForm, PublishButton } from "@/components/camilot/admin-tools"
import { Eyebrow, Notice, Panel, Section } from "@/components/camilot/bits"
import { statusLabel, statusVariant } from "@/components/camilot/campaign-meta"
import { Badge } from "@/components/ui/badge"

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
  const linked = detail.directory.filter((row) => row.link)

  return (
    <div className="grid grid-cols-1 gap-10">
      <header>
        <Eyebrow>
          {detail.owner?.name} · {detail.owner?.email}
        </Eyebrow>
        <h1 className="mt-2.5 text-[1.75rem] leading-tight sm:text-[2.125rem]">{detail.campaign.name}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem] text-muted-foreground">
          <Badge variant={statusVariant(detail.campaign.status)}>{statusLabel(detail.campaign.status)}</Badge>
          <span>{goalLabel(detail.campaign.primaryGoal)}</span>
          <span className="text-subtle">·</span>
          <span className="num">
            {detail.campaign.budget
              ? formatMoney(detail.campaign.budget, detail.campaign.currency)
              : "No budget"}
          </span>
        </p>
      </header>

      {detail.campaign.strategy ? (
        <Panel tone="sunken">
          <Eyebrow>Strategy summary</Eyebrow>
          <p className="mt-2 text-[0.8125rem] leading-6">
            {detail.campaign.strategy.campaignSummary.countDecision}
          </p>
          <p className="mt-2 text-[0.8125rem] leading-6 text-muted-foreground">
            {detail.campaign.strategy.rationale[0]}
          </p>
        </Panel>
      ) : (
        <Notice tone="warning">No strategy generated yet.</Notice>
      )}

      <Section
        eyebrow="Sourcing"
        title="Assigned creators"
        description={`${held.length} assigned but not published. ${detail.heldCount} held in total.`}
      >
        {linked.length ? (
          <ul className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border">
            {linked.map((row) => (
              <li
                key={row.creator.id}
                className="flex flex-wrap items-center justify-between gap-3 bg-card px-4 py-3 text-[0.8125rem]"
              >
                <span className="font-medium">{row.creator.name}</span>
                <span className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{row.link?.relationship}</Badge>
                  <Badge variant={row.link?.visibility === "published" ? "success" : "warning"}>
                    {row.link?.visibility}
                  </Badge>
                  <span className="num text-muted-foreground">fit {row.fit.overall}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No creators assigned to this campaign yet.</p>
        )}
        <div className="grid grid-cols-1 gap-4">
          <AssignCreator
            campaignId={detail.campaign.id}
            creators={creators.map((creator) => ({
              id: creator.id,
              name: creator.name,
              handle: creator.handle,
              niche: creator.niche,
              country: creator.country,
            }))}
          />
          <PublishButton campaignId={detail.campaign.id} />
        </div>
      </Section>

      <Section eyebrow="Notes" title="Operator log">
        {notes.length ? (
          <ul className="grid grid-cols-1">
            {notes.map((note) => (
              <li key={note.id} className="border-b border-border py-3 text-[0.8125rem] leading-6 last:border-b-0">
                {note.body}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No notes yet.</p>
        )}
        <NoteForm targetType="campaign" targetId={detail.campaign.id} />
      </Section>
    </div>
  )
}
