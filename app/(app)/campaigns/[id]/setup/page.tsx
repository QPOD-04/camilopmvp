import { notFound } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { campaignDetail } from "@/lib/db/queries"
import { CampaignWizard } from "@/components/camilot/wizard"

export const metadata = { title: "Campaign brief" }

export default async function SetupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireUser()
  const detail = await campaignDetail(user.id, id)
  if (!detail?.brand) notFound()
  return <CampaignWizard campaign={detail.campaign} brand={detail.brand} />
}
