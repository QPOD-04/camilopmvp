import { requireCreatorReady } from "@/lib/auth"
import { listOpenCampaigns } from "@/lib/product/workflow"
import { EmptyState, PageHeader } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Discover" }

export default async function CreatorDiscoverPage() {
  const user = await requireCreatorReady()
  const rows = await listOpenCampaigns(user.id).catch(() => [])
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Discover" title="Campaign opportunities" description="Only campaigns brands have opened to creators." />
      {rows.length === 0 ? (
        <EmptyState title="No campaign opportunities yet." body="Open briefs will appear here when brands publish them." />
      ) : (
        <ul className="grid gap-4">
          {rows.map((row) => (
            <li key={row.id} className="rounded-xl border border-border p-4">
              <a href={`/creator/campaigns/${row.id}`} className="font-medium hover:underline">
                {row.name}
              </a>
              <p className="mt-1 text-sm text-muted-foreground">
                {row.brandName} · {row.productType} · {row.objective || "Objective shared after you open it"}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {row.platforms.map((platform) => (
                  <Badge key={platform} variant="secondary">
                    {platform}
                  </Badge>
                ))}
                {row.deadline ? <Badge variant="secondary">Due {row.deadline}</Badge> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
