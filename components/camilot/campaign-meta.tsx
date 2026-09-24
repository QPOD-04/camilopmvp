import { cn } from "cn"
import { WORKFLOW_STATUSES } from "@/lib/domain/constants"
import type { Campaign, CampaignStatus, WorkflowStatus } from "@/lib/domain/types"

/** The five states a campaign moves through, in order. Mirrors CampaignStatus. */
export const CAMPAIGN_STAGES: { status: CampaignStatus; label: string; short: string }[] = [
  { status: "draft", label: "Brief", short: "Brief" },
  { status: "strategy_ready", label: "Strategy ready", short: "Strategy" },
  { status: "creator_sourcing", label: "Creator sourcing", short: "Sourcing" },
  { status: "recommendations_ready", label: "Recommendations ready", short: "Shortlist" },
  { status: "active", label: "Active", short: "Live" },
]

export function campaignStage(status: CampaignStatus) {
  const index = CAMPAIGN_STAGES.findIndex((stage) => stage.status === status)
  return index < 0 ? 0 : index
}

export function statusLabel(status: CampaignStatus) {
  return CAMPAIGN_STAGES[campaignStage(status)].label
}

export function statusVariant(status: CampaignStatus) {
  if (status === "active") return "success" as const
  if (status === "recommendations_ready") return "brand" as const
  if (status === "creator_sourcing") return "info" as const
  if (status === "strategy_ready") return "secondary" as const
  return "outline" as const
}

/** Five-segment stepper. Progress is read from the campaign status, nothing derived. */
export function CampaignProgress({
  status,
  className,
  labels = false,
}: {
  status: CampaignStatus
  className?: string
  labels?: boolean
}) {
  const current = campaignStage(status)
  return (
    <div className={className}>
      <div className="flex gap-1" role="img" aria-label={`Stage ${current + 1} of 5: ${statusLabel(status)}`}>
        {CAMPAIGN_STAGES.map((stage, index) => (
          <span
            key={stage.status}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors duration-300",
              index < current && "bg-primary/35",
              index === current && "bg-coral",
              index > current && "bg-surface-sunken"
            )}
          />
        ))}
      </div>
      {labels ? (
        <div className="mt-2 flex gap-1">
          {CAMPAIGN_STAGES.map((stage, index) => (
            <span
              key={stage.status}
              className={cn(
                "flex-1 truncate text-[0.6875rem] leading-4",
                index === current ? "font-medium text-foreground" : "text-subtle"
              )}
            >
              {stage.short}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** The single most useful link for a campaign given where it currently sits. */
export function campaignHref(campaign: Pick<Campaign, "id" | "status" | "strategy">) {
  if (!campaign.strategy) return `/campaigns/${campaign.id}/setup`
  if (campaign.status === "strategy_ready") return `/campaigns/${campaign.id}/strategy`
  return `/campaigns/${campaign.id}`
}

export function campaignNextStep(campaign: Pick<Campaign, "id" | "status" | "strategy" | "mode">) {
  if (!campaign.strategy) {
    return { label: "Finish the brief", href: `/campaigns/${campaign.id}/setup` }
  }
  if (campaign.status === "strategy_ready") {
    return { label: "Review the strategy", href: `/campaigns/${campaign.id}/strategy` }
  }
  if (campaign.status === "creator_sourcing") {
    return { label: "Open the workspace", href: `/campaigns/${campaign.id}` }
  }
  if (campaign.status === "recommendations_ready") {
    return { label: "Review recommended creators", href: `/campaigns/${campaign.id}/creators` }
  }
  return { label: "Open the workspace", href: `/campaigns/${campaign.id}` }
}

export function workflowStage(status: WorkflowStatus) {
  const index = WORKFLOW_STATUSES.findIndex((item) => item.id === status)
  return index < 0 ? 0 : index
}

export function workflowLabel(status: WorkflowStatus) {
  return WORKFLOW_STATUSES.find((item) => item.id === status)?.label ?? status
}

export function workflowVariant(status: WorkflowStatus) {
  if (status === "published") return "success" as const
  if (status === "approved" || status === "content_submitted") return "info" as const
  if (status === "confirmed") return "brand" as const
  if (status === "shortlisted") return "outline" as const
  return "secondary" as const
}
