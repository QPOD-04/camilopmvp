import { ArrowRightIcon, SparklesIcon } from "lucide-react"
import { requireUser } from "@/lib/auth"
import { goalLabel } from "@/lib/domain/constants"
import { campaignList } from "@/lib/db/queries"
import { formatDate, formatMoney } from "@/lib/format"
import { EmptyState, PageHeader } from "@/components/camilot/bits"
import {
  CampaignProgress,
  campaignHref,
  statusLabel,
  statusVariant,
} from "@/components/camilot/campaign-meta"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Campaigns" }

export default async function CampaignsPage() {
  const user = await requireUser()
  const campaigns = await campaignList(user.id)

  if (!campaigns.length) {
    return (
      <div className="grid grid-cols-1 gap-8">
        <PageHeader eyebrow="Campaigns" title="No campaigns yet" />
        <EmptyState
          icon={SparklesIcon}
          title="Brief your first campaign"
          body="A campaign is a brief: product, goal, audience, market, and budget. The strategy comes after that."
          action={
            <Button
              nativeButton={false}
              render={<a href={user.onboardingComplete ? "/campaigns/new" : "/onboarding"} />}
            >
              Create campaign
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Campaigns"
        title="All campaigns"
        description={`${campaigns.length} brief${campaigns.length === 1 ? "" : "s"} in this workspace.`}
        actions={
          <Button nativeButton={false} render={<a href="/campaigns/new" />}>
            Create campaign
          </Button>
        }
      />
      <ul className="grid grid-cols-1 gap-3">
        {campaigns.map((campaign) => (
          <li key={campaign.id}>
            <a
              href={campaignHref(campaign)}
              className="group grid grid-cols-1 gap-4 rounded-xl border border-border bg-card p-5 transition-[border-color,box-shadow] duration-150 hover:border-border-strong hover:shadow-sm sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-center sm:gap-8"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className="truncate text-base font-medium">{campaign.name}</p>
                  <Badge variant={statusVariant(campaign.status)}>{statusLabel(campaign.status)}</Badge>
                </div>
                <p className="mt-1 text-[0.8125rem] text-muted-foreground">
                  {campaign.primaryGoal ? goalLabel(campaign.primaryGoal) : "Goal not set"}
                  {campaign.budget ? ` · ${formatMoney(campaign.budget, campaign.currency)}` : ""}
                  {campaign.audience.country ? ` · ${campaign.audience.country}` : ""}
                  {` · updated ${formatDate(campaign.updatedAt)}`}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <CampaignProgress status={campaign.status} className="flex-1" />
                <ArrowRightIcon className="size-4 shrink-0 text-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground" />
              </div>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
