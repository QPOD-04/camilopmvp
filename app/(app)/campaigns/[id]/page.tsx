import { notFound } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { campaignDetail } from "@/lib/db/queries"
import { Workspace } from "@/components/cadence/workspace"

export const metadata = { title: "Workspace" }

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireUser()
  const detail = await campaignDetail(user.id, id)
  if (!detail) notFound()
  return (
    <Workspace
      campaign={detail.campaign}
      links={detail.links}
      requests={detail.requests}
      userName={user.name}
      userEmail={user.email}
    />
  )
}
