import { requireBrandReady } from "@/lib/auth"
import { PageHeader } from "@/components/camilot/bits"
import { CampaignCreateForm } from "@/components/camilot/product/campaign-form"

export const metadata = { title: "New campaign" }

export default async function NewBrandCampaignPage() {
  await requireBrandReady()
  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Campaigns"
        title="Create a campaign"
        description="Influencer, affiliate, or clipping. Save a draft or generate a strategy when you have enough of an objective."
      />
      <CampaignCreateForm />
    </div>
  )
}
