import { requireCreatorReady } from "@/lib/auth"
import { productDb } from "@/lib/product/core"
import { creatorIdForUser } from "@/lib/product/workflow"
import { EmptyState, PageHeader } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Creator campaigns" }

export default async function CreatorCampaignsPage() {
  const user = await requireCreatorReady()
  let rows: { id: string; name: string; relationship: string }[] = []
  try {
    const creatorId = await creatorIdForUser(user.id)
    const supabase = await productDb()
    const links = await supabase.from("campaign_creators").select("campaign_id, relationship").eq("creator_id", creatorId)
    const ids = (links.data ?? []).map((row) => String((row as { campaign_id: string }).campaign_id))
    const campaigns = ids.length ? await supabase.from("campaigns").select("id, name").in("id", ids) : { data: [] }
    const names = new Map((campaigns.data ?? []).map((row) => [String((row as { id: string }).id), String((row as { name: string }).name)]))
    rows = (links.data ?? []).map((row) => ({
      id: String((row as { campaign_id: string }).campaign_id),
      name: names.get(String((row as { campaign_id: string }).campaign_id)) ?? "Campaign",
      relationship: String((row as { relationship: string }).relationship),
    }))
  } catch {
    rows = []
  }
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Campaigns" title="Campaigns" />
      {rows.length === 0 ? (
        <EmptyState title="No campaigns yet." body="Confirmed brand work will list here. Nothing is invented." />
      ) : (
        <ul>
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 border-b border-border py-3">
              <a href={`/creator/campaigns/${row.id}`} className="text-sm font-medium hover:underline">
                {row.name}
              </a>
              <Badge variant="secondary">{row.relationship}</Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
