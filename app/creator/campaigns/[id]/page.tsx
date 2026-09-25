import { notFound } from "next/navigation"
import { requireCreatorReady } from "@/lib/auth"
import { campaignWorkspace } from "@/lib/product/workflow"
import { ProductError } from "@/lib/product/core"
import { PageHeader } from "@/components/camilot/bits"
import { CreatorCampaignWorkspace } from "@/components/camilot/product/campaign-workspace"

export const metadata = { title: "Campaign" }

export default async function CreatorCampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCreatorReady()
  const { id } = await params
  const workspace = await campaignWorkspace(user.id, id, "creator").catch((error) => {
    if (error instanceof ProductError) return null
    throw error
  })
  if (!workspace) notFound()
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow={workspace.brandName} title={workspace.campaign.name} />
      <CreatorCampaignWorkspace
        campaign={workspace.campaign}
        brandName={workspace.brandName}
        briefs={workspace.briefs}
        submissions={workspace.submissions}
        invitations={workspace.invitations}
        applications={workspace.applications}
        viewerCreatorId={workspace.viewerCreatorId}
      />
    </div>
  )
}
