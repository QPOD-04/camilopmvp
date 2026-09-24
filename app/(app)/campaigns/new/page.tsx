import { redirect } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { createCampaign } from "@/lib/db/mutations"
import { brandFor } from "@/lib/db/queries"

export default async function NewCampaignPage() {
  const user = await requireUser()
  const brand = await brandFor(user.id)
  if (!brand) redirect("/onboarding")
  const campaign = await createCampaign(user.id)
  redirect(`/campaigns/${campaign.id}/setup`)
}
