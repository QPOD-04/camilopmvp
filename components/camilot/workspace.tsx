"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { cn } from "cn"
import { ArrowRightIcon, HeadsetIcon, UsersRoundIcon } from "lucide-react"
import { managedRequestAction, modeAction, workflowAction } from "@/lib/actions/campaigns"
import { WORKFLOW_STATUSES, goalLabel } from "@/lib/domain/constants"
import type { Campaign, ManagedRequest, WorkflowStatus } from "@/lib/domain/types"
import type { LinkedCreator } from "@/lib/db/records"
import { formatDate, formatMoney, platformLabel } from "@/lib/format"
import { CreatorAvatar } from "@/components/camilot/avatar"
import {
  EmptyState,
  Eyebrow,
  Field,
  Metric,
  MetricRail,
  MetricRailItem,
  Notice,
  Panel,
  Section,
  Spinner,
} from "@/components/camilot/bits"
import {
  CampaignProgress,
  statusLabel,
  statusVariant,
  workflowLabel,
  workflowStage,
  workflowVariant,
} from "@/components/camilot/campaign-meta"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

export function Workspace({
  campaign,
  links,
  requests,
  userName,
  userEmail,
}: {
  campaign: Campaign
  links: LinkedCreator[]
  requests: ManagedRequest[]
  userName: string
  userEmail: string
}) {
  const router = useRouter()
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const [showManaged, setShowManaged] = useState(campaign.mode === "managed")
  const activated = links.filter((row) => row.link.relationship === "activated")
  const roster = links.filter((row) => row.link.relationship !== "recommended")
  const published = activated.filter((row) => row.link.workflowStatus === "published")
  const approvedAt = campaign.shortlistApprovedAt
  const daysLeft = approvedAt
    ? Math.ceil((new Date(approvedAt).getTime() + 7 * 86_400_000 - new Date().getTime()) / 86_400_000)
    : null
  const creditsUsed = activated.reduce((total, row) => total + row.link.creditsCharged, 0)

  return (
    <div className="grid grid-cols-1 gap-10">
      {/* Header ---------------------------------------------------------- */}
      <header className="grid grid-cols-1 gap-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <Eyebrow>Campaign workspace</Eyebrow>
            <h1 className="mt-2.5 text-[1.75rem] leading-[1.1] sm:text-[2.125rem] lg:text-[2.5rem]">
              {campaign.name}
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem] text-muted-foreground">
              <Badge variant={statusVariant(campaign.status)}>{statusLabel(campaign.status)}</Badge>
              <span>{goalLabel(campaign.primaryGoal)}</span>
              <span className="text-subtle">·</span>
              <span className="num">{formatMoney(campaign.budget, campaign.currency)}</span>
              {[campaign.audience.city, campaign.audience.country].filter(Boolean).length ? (
                <>
                  <span className="text-subtle">·</span>
                  <span>{[campaign.audience.city, campaign.audience.country].filter(Boolean).join(", ")}</span>
                </>
              ) : null}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button nativeButton={false} variant="outline" render={<a href={`/campaigns/${campaign.id}/strategy`} />}>
              Strategy
            </Button>
            <Button nativeButton={false} render={<a href={`/campaigns/${campaign.id}/creators`} />}>
              Creators
              <ArrowRightIcon />
            </Button>
          </div>
        </div>
        <CampaignProgress status={campaign.status} labels />
      </header>

      {/* Operating metrics ---------------------------------------------- */}
      <MetricRail columns={4}>
        <MetricRailItem>
          <Metric label="Activated" value={activated.length} hint={`${creditsUsed} credits used`} />
        </MetricRailItem>
        <MetricRailItem>
          <Metric
            label="Published"
            value={published.length}
            tone={published.length ? "success" : "default"}
            hint={activated.length ? `of ${activated.length} activated` : "Nothing live yet"}
          />
        </MetricRailItem>
        <MetricRailItem>
          <Metric
            label="Mode"
            value={
              <span className="text-xl sm:text-2xl">
                {campaign.mode === "managed" ? "Managed" : campaign.mode === "self_serve" ? "Self-serve" : "Not chosen"}
              </span>
            }
            hint={campaign.mode === "managed" ? "A specialist is on it" : campaign.mode === "self_serve" ? "You run outreach" : "Pick one below"}
          />
        </MetricRailItem>
        <MetricRailItem tone="ink">
          <Metric
            tone="ink"
            label="7-day target"
            value={
              daysLeft == null ? (
                <span className="text-xl sm:text-2xl">Not started</span>
              ) : daysLeft > 0 ? (
                `${daysLeft}d`
              ) : (
                <span className="text-xl sm:text-2xl">Elapsed</span>
              )
            }
            hint={
              daysLeft == null
                ? "The clock starts when you activate a shortlist."
                : daysLeft > 0
                  ? "Left in the target window."
                  : "Keep statuses current as creators reply."
            }
          />
        </MetricRailItem>
      </MetricRail>

      <p className="text-xs leading-6 text-muted-foreground">
        Target: first campaign video live within 7 days of creator shortlist approval, subject to brand and
        creator dependencies.
      </p>

      {/* Mode choice ---------------------------------------------------- */}
      {activated.length > 0 && campaign.mode === "unset" ? (
        <Section eyebrow="Choose how to run it" title="Who handles execution?">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
              <UsersRoundIcon className="size-5 text-coral" />
              <div>
                <h3 className="text-base font-medium">Self-serve</h3>
                <p className="mt-1.5 text-[0.8125rem] leading-6 text-muted-foreground">
                  You choose creators, you handle communication, and you manage execution. Camilot keeps the
                  strategy, the shortlist, and the status workflow.
                </p>
              </div>
              <Button
                className="mt-auto w-fit"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await modeAction(campaign.id, "self_serve")
                    router.refresh()
                  })
                }
              >
                Run it yourself
              </Button>
            </div>
            <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
              <HeadsetIcon className="size-5 text-cobalt" />
              <div>
                <h3 className="text-base font-medium">Managed</h3>
                <p className="mt-1.5 text-[0.8125rem] leading-6 text-muted-foreground">
                  Need an expert to handle it? Get help from an experienced influencer marketing specialist.
                </p>
              </div>
              <Button variant="outline" className="mt-auto w-fit" onClick={() => setShowManaged(true)}>
                Request a specialist
              </Button>
            </div>
          </div>
        </Section>
      ) : null}

      {showManaged ? (
        <form
          className="grid grid-cols-1 gap-6 rounded-xl border border-border bg-card p-6"
          onSubmit={(event) => {
            event.preventDefault()
            const formData = new FormData(event.currentTarget)
            setError("")
            start(async () => {
              const result = await managedRequestAction(formData)
              if (!result.ok) setError(result.error)
              else router.refresh()
            })
          }}
        >
          <div>
            <h2 className="text-lg sm:text-xl">Ask a specialist</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              A Camilot specialist takes over outreach, negotiation and delivery for this campaign.
            </p>
          </div>
          <input type="hidden" name="campaignId" value={campaign.id} />
          <input type="hidden" name="currency" value={campaign.currency} />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Field label="Name">
              <input name="name" className="field" defaultValue={userName} required />
            </Field>
            <Field label="Email">
              <input name="email" type="email" className="field" defaultValue={userEmail} required />
            </Field>
            <Field label={`Budget (${campaign.currency})`}>
              <input name="budget" className="field" defaultValue={campaign.budget} />
            </Field>
            <Field label="Creator count">
              <input
                name="creatorCount"
                className="field"
                defaultValue={
                  activated.length || campaign.strategy?.campaignSummary.recommendedCreatorCount || ""
                }
              />
            </Field>
            <Field label="Deadline" className="sm:col-span-2">
              <input name="deadline" type="date" className="field" required />
            </Field>
          </div>
          <Field label="Requirements">
            <Textarea name="requirements" placeholder="What you need the specialist to take over." />
          </Field>
          <Field label="Notes" optional>
            <Textarea name="notes" />
          </Field>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <div className="flex items-center gap-3 border-t border-border pt-5">
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner /> : null}
              {pending ? "Sending" : "Submit request"}
            </Button>
            {campaign.mode !== "managed" ? (
              <Button type="button" variant="ghost" onClick={() => setShowManaged(false)}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      ) : null}

      {requests.length ? (
        <Section eyebrow="Specialist requests" title="Handover history">
          <ul className="grid grid-cols-1">
            {requests.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border py-3 last:border-b-0"
              >
                <span className="text-[0.8125rem]">
                  {request.creatorCount} creators · {formatMoney(request.budget, request.currency)} · deadline{" "}
                  {request.deadline}
                </span>
                <span className="flex items-center gap-3">
                  <Badge variant={request.status === "closed" ? "success" : "info"}>{request.status}</Badge>
                  <span className="text-xs text-subtle">{formatDate(request.createdAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {/* Roster --------------------------------------------------------- */}
      <Section
        eyebrow="Roster"
        title={`${roster.length} creator${roster.length === 1 ? "" : "s"} in play`}
        actions={
          roster.length ? (
            <Button nativeButton={false} variant="outline" size="sm" render={<a href={`/campaigns/${campaign.id}/creators`} />}>
              Add more
            </Button>
          ) : null
        }
      >
        {roster.length === 0 ? (
          <EmptyState
            icon={UsersRoundIcon}
            title="No creators activated yet"
            body="Shortlist creators, then confirm the credit spend. The workspace tracks every creator from outreach to published post after that."
            action={
              <Button nativeButton={false} render={<a href={`/campaigns/${campaign.id}/creators`} />}>
                Go to creators
              </Button>
            }
          />
        ) : (
          <ul className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border">
            {roster.map((row) => {
              const stage = workflowStage(row.link.workflowStatus)
              return (
                <li
                  key={row.link.id}
                  className="grid grid-cols-1 gap-4 bg-card p-4 sm:grid-cols-[auto_minmax(0,1fr)_13rem] sm:items-center sm:gap-5 sm:p-5"
                >
                  <CreatorAvatar name={row.creator.name} className="size-10 text-xs" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`/creators/${row.creator.id}?campaign=${campaign.id}`}
                        className="truncate text-sm font-medium hover:underline"
                      >
                        {row.creator.name}
                      </a>
                      <Badge variant={workflowVariant(row.link.workflowStatus)}>
                        {workflowLabel(row.link.workflowStatus)}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      @{row.creator.handle} · {platformLabel(row.creator.platform)} ·{" "}
                      {row.link.relationship === "activated"
                        ? `${row.link.creditsCharged} credits used`
                        : "Not activated"}
                    </p>
                    <div className="mt-2.5 flex gap-0.5" aria-hidden>
                      {WORKFLOW_STATUSES.map((status, index) => (
                        <span
                          key={status.id}
                          title={status.label}
                          className={cn(
                            "h-1 flex-1 rounded-full transition-colors duration-300",
                            index < stage && "bg-primary/30",
                            index === stage && "bg-coral",
                            index > stage && "bg-surface-sunken"
                          )}
                        />
                      ))}
                    </div>
                  </div>
                  <select
                    className="field"
                    aria-label={`Workflow status for ${row.creator.name}`}
                    value={row.link.workflowStatus}
                    onChange={(event) => {
                      start(async () => {
                        await workflowAction(campaign.id, row.creator.id, event.target.value as WorkflowStatus)
                        router.refresh()
                      })
                    }}
                  >
                    {WORKFLOW_STATUSES.map((status) => (
                      <option key={status.id} value={status.id}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </li>
              )
            })}
          </ul>
        )}
      </Section>

      {/* Timeline ------------------------------------------------------- */}
      {campaign.strategy ? (
        <Section
          eyebrow="Milestones"
          title="Seven days to first post"
          description={campaign.strategy.campaignTimeline.targetStatement}
        >
          <ol className="grid grid-cols-1">
            {campaign.strategy.campaignTimeline.phases.map((phase, index, all) => (
              <li key={phase.title} className="relative grid grid-cols-[4rem_minmax(0,1fr)] gap-4 pb-6 last:pb-0">
                {index < all.length - 1 ? (
                  <span className="absolute top-3 left-[4.1875rem] h-full w-px bg-border" aria-hidden />
                ) : null}
                <span className="num pt-0.5 text-xs text-subtle">{phase.day}</span>
                <span className="relative pl-5">
                  <span
                    className="absolute top-1.5 left-0 size-2 rounded-full bg-coral ring-3 ring-background"
                    aria-hidden
                  />
                  <span className="block text-sm font-medium">{phase.title}</span>
                  <span className="mt-0.5 block text-[0.8125rem] leading-6 text-muted-foreground">
                    {phase.detail}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          {campaign.strategy.campaignTimeline.riskNote ? (
            <Panel tone="sunken">
              <p className="text-xs leading-6 text-muted-foreground">
                {campaign.strategy.campaignTimeline.riskNote}
              </p>
            </Panel>
          ) : null}
        </Section>
      ) : null}
    </div>
  )
}
