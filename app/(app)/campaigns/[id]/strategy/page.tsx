import { notFound } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { campaignDetail } from "@/lib/db/queries"
import { StrategyView } from "@/components/cadence/strategy-view"

export const metadata = { title: "Strategy" }

export default async function StrategyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireUser()
  const detail = await campaignDetail(user.id, id)
  if (!detail) notFound()
  return <StrategyView campaign={detail.campaign} />
}
