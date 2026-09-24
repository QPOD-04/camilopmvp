import { requireUser } from "@/lib/auth"
import { goalLabel } from "@/lib/domain/constants"
import { campaignList } from "@/lib/db/queries"
import { formatMoney } from "@/lib/format"
import { EmptyState } from "@/components/cadence/bits"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Campaigns" }

export default async function CampaignsPage() {
  const user = await requireUser()
  const campaigns = await campaignList(user.id)
  if (!campaigns.length) {
    return (
      <EmptyState
        title="No campaigns yet"
        body="A campaign is a brief: product, goal, audience, market, and budget. The strategy comes after that."
        action={<Button nativeButton={false} className="h-10" render={<a href={user.onboardingComplete ? "/campaigns/new" : "/onboarding"} />}>Create campaign</Button>}
      />
    )
  }
  return (
    <div className="grid gap-6">
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-4xl">All campaigns</h1>
        <Button nativeButton={false} className="h-10" render={<a href="/campaigns/new" />}>Create campaign</Button>
      </div>
      <div className="grid gap-3">
        {campaigns.map((campaign) => (
          <a key={campaign.id} href={campaign.strategy ? `/campaigns/${campaign.id}` : `/campaigns/${campaign.id}/setup`} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{campaign.status.replaceAll("_", " ")}</p>
            <p className="mt-1 text-xl">{campaign.name}</p>
            <p className="text-sm text-muted-foreground">
              {campaign.primaryGoal ? goalLabel(campaign.primaryGoal) : "Goal not set"}
              {campaign.budget ? ` · ${formatMoney(campaign.budget, campaign.currency)}` : ""}
            </p>
          </a>
        ))}
      </div>
    </div>
  )
}
