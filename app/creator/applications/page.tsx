import { requireCreatorReady } from "@/lib/auth"
import { listOpenCampaigns } from "@/lib/product/workflow"
import { EmptyState, PageHeader } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Applications" }

export default async function CreatorApplicationsPage() {
  const user = await requireCreatorReady()
  const rows = await listOpenCampaigns(user.id).catch(() => [])
  const mine = rows.filter((row) => row.application || row.invitation)
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Applications" title="Applications" />
      {mine.length === 0 ? (
        <EmptyState title="No applications yet." body="Apply from Discover. Invitations also appear here." />
      ) : (
        <ul className="grid gap-3">
          {mine.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 border-b border-border py-3">
              <a href={`/creator/campaigns/${row.id}`} className="text-sm font-medium hover:underline">
                {row.name}
              </a>
              <Badge variant="secondary">
                {row.application
                  ? String((row.application as { status?: string }).status)
                  : String((row.invitation as { status?: string } | null)?.status ?? "invited")}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
