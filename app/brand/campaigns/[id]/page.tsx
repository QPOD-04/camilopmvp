import { notFound } from "next/navigation"
import { requireBrandReady } from "@/lib/auth"
import { campaignWorkspace } from "@/lib/product/workflow"
import { plannerName } from "@/lib/product/campaigns"
import { ProductError } from "@/lib/product/core"
import { PageHeader } from "@/components/camilot/bits"
import { BrandCampaignWorkspace } from "@/components/camilot/product/campaign-workspace"
import { CampaignCreateForm } from "@/components/camilot/product/campaign-form"

export const metadata = { title: "Campaign" }

export default async function BrandCampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireBrandReady()
  const { id } = await params
  const workspace = await campaignWorkspace(user.id, id, "brand").catch((error) => {
    if (error instanceof ProductError) return null
    throw error
  })
  if (!workspace) notFound()
  return (
    <div className="grid gap-10">
      <PageHeader
        eyebrow={workspace.campaign.productType}
        title={workspace.campaign.name}
        description={workspace.campaign.description || workspace.campaign.primaryGoal || "Campaign workspace"}
      />
      {workspace.campaign.lifecycle === "draft" || workspace.campaign.lifecycle === "strategy_generated" ? (
        <CampaignCreateForm
          campaignId={workspace.campaign.id}
          initial={{
            productType: workspace.campaign.productType,
            name: workspace.campaign.name,
            objective: workspace.campaign.primaryGoal,
            productService: workspace.campaign.productService,
            description: workspace.campaign.description,
            targetAudience: String(workspace.campaign.audience.notes ?? ""),
            geography: String(workspace.campaign.audience.country ?? ""),
            platforms: workspace.campaign.platforms,
            categories: workspace.campaign.categories,
            niches: workspace.campaign.niches,
            contentTypes: workspace.campaign.contentTypes,
            deliverables: workspace.campaign.deliverables,
            budget: workspace.campaign.budget,
            currency: workspace.campaign.currency,
            creatorCount: workspace.campaign.requestedCreatorCount,
            followerMin: workspace.campaign.followerMin,
            followerMax: workspace.campaign.followerMax,
            engagementMin: workspace.campaign.engagementMin,
            engagementMax: workspace.campaign.engagementMax,
            launchDate: workspace.campaign.launchDate,
            additionalRequirements: workspace.campaign.additionalRequirements,
            applicationDeadline: workspace.campaign.applicationDeadline,
            compensationModel: workspace.campaign.compensationModel,
            compensationAmount: workspace.campaign.compensationAmount,
          }}
        />
      ) : null}
      <BrandCampaignWorkspace
        campaign={workspace.campaign}
        strategies={workspace.strategies}
        creators={workspace.creators}
        applications={workspace.applications}
        briefs={workspace.briefs}
        submissions={workspace.submissions}
        publications={workspace.publications}
        events={workspace.events}
        metrics={workspace.metrics}
        affiliate={workspace.affiliate}
        publicCreators={workspace.publicCreators}
        planner={plannerName()}
      />
    </div>
  )
}
