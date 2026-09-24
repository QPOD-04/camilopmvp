import { notFound } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { creditAccount, campaignDetail } from "@/lib/db/queries"
import { Notice, PageHeader } from "@/components/camilot/bits"
import { CreatorBrowser } from "@/components/camilot/creator-browser"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Creators" }

export default async function CampaignCreatorsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireUser()
  const [detail, account] = await Promise.all([campaignDetail(user.id, id), creditAccount(user.id)])
  if (!detail) notFound()
  const saved = new Set(detail.savedIds)
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow={detail.campaign.name}
        title="Recommended creators"
        description="Each creator is scored against this brief. Shortlist the ones you want, then activate them together."
        actions={
          <>
            <Button nativeButton={false} variant="outline" render={<a href={`/campaigns/${id}/strategy`} />}>
              Strategy
            </Button>
            <Button nativeButton={false} variant="ghost" render={<a href={`/campaigns/${id}`} />}>
              Workspace
            </Button>
          </>
        }
      />
      {!detail.campaign.strategy ? (
        <Notice tone="warning" title="No strategy yet">
          Generate a strategy before recommendations are scored against this brief.{" "}
          <a className="underline" href={`/campaigns/${id}/setup`}>
            Finish the brief
          </a>
        </Notice>
      ) : null}
      <CreatorBrowser
        campaign={detail.campaign}
        balance={account?.balance ?? 0}
        sourcing={detail.campaign.status === "creator_sourcing"}
        rows={detail.directory.map((row) => ({
          creator: row.creator,
          fit: row.fit,
          relationship:
            row.link && row.link.visibility === "published"
              ? row.link.relationship
              : row.link?.relationship === "shortlisted" || row.link?.relationship === "activated"
                ? row.link.relationship
                : null,
          saved: saved.has(row.creator.id),
          published: Boolean(
            row.link && (row.link.visibility === "published" || row.link.relationship !== "recommended")
          ),
        }))}
      />
    </div>
  )
}
