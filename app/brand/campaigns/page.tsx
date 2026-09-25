import { requireBrandReady } from "@/lib/auth"
import { listBrandCampaigns } from "@/lib/product/campaigns"
import { lifecycleLabel } from "@/lib/product/states"
import { formatDate } from "@/lib/format"
import { EmptyState, PageHeader } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { SparklesIcon } from "lucide-react"

export const metadata = { title: "Brand campaigns" }

export default async function BrandCampaignsPage() {
  const user = await requireBrandReady()
  const campaigns = await listBrandCampaigns(user.id)
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Campaigns"
        title="Campaigns"
        description="Create, strategy, matching, briefing, content, and publishing."
        actions={
          <Button nativeButton={false} render={<a href="/brand/campaigns/new" />}>
            Create campaign
          </Button>
        }
      />
      {campaigns.length === 0 ? (
        <EmptyState
          icon={SparklesIcon}
          title="No campaigns yet."
          body="Create an influencer, affiliate, or clipping campaign. Nothing is invented here."
        />
      ) : (
        <ul>
          {campaigns.map((campaign) => (
            <li key={campaign.id} className="flex items-center justify-between gap-3 border-b border-border py-4">
              <div>
                <a href={`/brand/campaigns/${campaign.id}`} className="text-sm font-medium hover:underline">
                  {campaign.name}
                </a>
                <p className="text-xs text-muted-foreground">
                  {campaign.productType} · Updated {formatDate(campaign.updatedAt)}
                </p>
              </div>
              <Badge variant="secondary">{lifecycleLabel(campaign.lifecycle)}</Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
