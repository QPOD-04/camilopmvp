import { requireBrandReady } from "@/lib/auth"
import { brandWorkspace } from "@/lib/db/brand-account"
import { formatDate } from "@/lib/format"
import { EmptyState, PageHeader } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { SparklesIcon } from "lucide-react"

export const metadata = { title: "Brand campaigns" }

export default async function BrandCampaignsPage() {
  const user = await requireBrandReady()
  const workspace = await brandWorkspace(user.id)
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Campaigns"
        title="Campaigns"
        description="Execution, approvals, and publishing are not in this release."
        actions={
          <Button nativeButton={false} render={<a href="/campaigns/new" />}>
            Create campaign
          </Button>
        }
      />
      {workspace.campaigns.length === 0 ? (
        <EmptyState
          icon={SparklesIcon}
          title="No campaigns yet."
          body="Creating a campaign uses the existing brief. The marketplace workflow is next."
        />
      ) : (
        <ul>
          {workspace.campaigns.map((campaign) => (
            <li key={campaign.id} className="flex items-center justify-between gap-3 border-b border-border py-4">
              <div>
                <a href={`/campaigns/${campaign.id}`} className="text-sm font-medium hover:underline">
                  {campaign.name}
                </a>
                <p className="text-xs text-muted-foreground">Updated {formatDate(campaign.updatedAt)}</p>
              </div>
              <Badge variant="secondary">{campaign.status.replaceAll("_", " ")}</Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
