import { redirect } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { createCampaign } from "@/lib/db/mutations"
import { dashboardData } from "@/lib/db/queries"

export default async function NewCampaignPage() {
  const user = await requireUser()
  const data = await dashboardData(user.id)
  if (!data.brand) redirect("/onboarding")
  const campaign = await createCampaign(user.id)
  redirect(`/campaigns/${campaign.id}/setup`)
}
