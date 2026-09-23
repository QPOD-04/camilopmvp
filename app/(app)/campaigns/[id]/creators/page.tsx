import { notFound } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { creditSummary, campaignDetail } from "@/lib/db/queries"
import { CreatorBrowser } from "@/components/cadence/creator-browser"

export const metadata = { title: "Creators" }

export default async function CampaignCreatorsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireUser()
  const [detail, credits] = await Promise.all([campaignDetail(user.id, id), creditSummary(user.id)])
  if (!detail) notFound()
  const saved = new Set(detail.savedIds)
  return (
    <div className="grid gap-4">
      <div>
        <p className="text-sm text-muted-foreground">{detail.campaign.name}</p>
        <h1 className="text-4xl">Creators</h1>
      </div>
      {!detail.campaign.strategy ? (
        <p className="text-sm text-muted-foreground">Generate a strategy before recommendations are scored against this brief.</p>
      ) : null}
      <CreatorBrowser
        campaign={detail.campaign}
        balance={credits.account?.balance ?? 0}
        sourcing={detail.campaign.status === "creator_sourcing"}
        rows={detail.directory.map((row) => ({
          creator: row.creator,
          fit: row.fit,
          relationship: row.link && row.link.visibility === "published" ? row.link.relationship : row.link?.relationship === "shortlisted" || row.link?.relationship === "activated" ? row.link.relationship : null,
          saved: saved.has(row.creator.id),
          published: Boolean(row.link && (row.link.visibility === "published" || row.link.relationship !== "recommended")),
        }))}
      />
    </div>
  )
}
