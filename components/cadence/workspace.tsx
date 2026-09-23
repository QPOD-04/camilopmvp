"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { managedRequestAction, modeAction, workflowAction } from "@/lib/actions/campaigns"
import { WORKFLOW_STATUSES, goalLabel } from "@/lib/domain/constants"
import type { Campaign, ManagedRequest, WorkflowStatus } from "@/lib/domain/types"
import type { LinkedCreator } from "@/lib/db/records"
import { formatDate, formatMoney, platformLabel } from "@/lib/format"
import { CreatorAvatar } from "@/components/cadence/avatar"
import { Notice } from "@/components/cadence/bits"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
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
  const approvedAt = campaign.shortlistApprovedAt
  const daysLeft = approvedAt
    ? Math.ceil((new Date(approvedAt).getTime() + 7 * 86_400_000 - new Date().getTime()) / 86_400_000)
    : null

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{goalLabel(campaign.primaryGoal)} · {formatMoney(campaign.budget, campaign.currency)}</p>
          <h1 className="text-4xl">{campaign.name}</h1>
        </div>
        <Button variant="outline" className="h-10" render={<Link href={`/campaigns/${campaign.id}/strategy`} />}>Strategy</Button>
      </div>

      <section className="grid gap-3 md:grid-cols-3">
        <article className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Audience</p>
          <p className="mt-2 text-sm leading-6">{[campaign.audience.city, campaign.audience.country].filter(Boolean).join(", ") || "Not set"}</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Mode</p>
          <p className="mt-2 text-sm">{campaign.mode === "managed" ? "Managed by a specialist" : campaign.mode === "self_serve" ? "Self-serve" : "Not chosen yet"}</p>
        </article>
        <article className="rounded-2xl bg-primary p-4 text-primary-foreground">
          <p className="text-xs text-primary-foreground/70">7-day target</p>
          <p className="mt-2 text-sm leading-6">
            {daysLeft == null
              ? "The clock starts when you activate a shortlist."
              : daysLeft > 0
                ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left in the target window.`
                : "The target window has passed. Keep statuses current as creators reply."}
          </p>
        </article>
      </section>

      <p className="text-sm text-muted-foreground">
        Target: first campaign video live within 7 days of creator shortlist approval, subject to brand and creator dependencies.
      </p>

      {activated.length === 0 ? (
        <Notice title="No creators activated yet">
          Shortlist creators, then confirm the credit spend. The workspace tracks them after that.
          <Link className="mt-2 block underline" href={`/campaigns/${campaign.id}/creators`}>Go to creators</Link>
        </Notice>
      ) : null}

      {activated.length > 0 && campaign.mode === "unset" ? (
        <section className="grid gap-3 md:grid-cols-2">
          <article className="rounded-3xl border border-border bg-card p-5">
            <h2 className="text-3xl">Self-serve</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">You choose creators, you handle communication, and you manage execution. Cadence keeps the strategy, the shortlist, and the status workflow.</p>
            <Button className="mt-4 h-10" disabled={pending} onClick={() => start(async () => { await modeAction(campaign.id, "self_serve"); router.refresh() })}>Run it yourself</Button>
          </article>
          <article className="rounded-3xl border border-border bg-card p-5">
            <h2 className="text-3xl">Managed</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Need an expert to handle it? Get help from an experienced influencer marketing specialist.</p>
            <Button variant="outline" className="mt-4 h-10" onClick={() => setShowManaged(true)}>Request a specialist</Button>
          </article>
        </section>
      ) : null}

      {showManaged ? (
        <form
          className="grid gap-3 rounded-3xl border border-border bg-card p-5"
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
          <h2 className="text-3xl">Ask a specialist</h2>
          <input type="hidden" name="campaignId" value={campaign.id} />
          <input type="hidden" name="currency" value={campaign.currency} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1"><Label>Name</Label><input name="name" className="field" defaultValue={userName} required /></label>
            <label className="grid gap-1"><Label>Email</Label><input name="email" type="email" className="field" defaultValue={userEmail} required /></label>
            <label className="grid gap-1"><Label>Budget</Label><input name="budget" className="field" defaultValue={campaign.budget} /></label>
            <label className="grid gap-1"><Label>Creator count</Label><input name="creatorCount" className="field" defaultValue={activated.length || campaign.strategy?.campaignSummary.recommendedCreatorCount || ""} /></label>
            <label className="grid gap-1 sm:col-span-2"><Label>Deadline</Label><input name="deadline" type="date" className="field" required /></label>
          </div>
          <label className="grid gap-1"><Label>Requirements</Label><Textarea name="requirements" placeholder="What you need the specialist to take over." /></label>
          <label className="grid gap-1"><Label>Notes</Label><Textarea name="notes" /></label>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button type="submit" disabled={pending} className="h-10 w-fit">{pending ? "Sending…" : "Submit request"}</Button>
        </form>
      ) : null}

      {requests.length ? (
        <section className="grid gap-2">
          <h2 className="text-2xl">Specialist requests</h2>
          {requests.map((request) => (
            <p key={request.id} className="text-sm text-muted-foreground">{formatDate(request.createdAt)} · {request.status} · deadline {request.deadline}</p>
          ))}
        </section>
      ) : null}

      <section className="grid gap-3">
        <h2 className="text-3xl">Creators</h2>
        {links.filter((row) => row.link.relationship !== "recommended").length === 0 ? (
          <p className="text-sm text-muted-foreground">Shortlisted and activated creators will appear here.</p>
        ) : (
          links.filter((row) => row.link.relationship !== "recommended").map((row) => (
            <article key={row.link.id} className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-[auto_1fr_auto] md:items-center">
              <CreatorAvatar name={row.creator.name} className="size-11 text-sm" />
              <div>
                <p className="font-medium">{row.creator.name}</p>
                <p className="text-sm text-muted-foreground">@{row.creator.handle} · {platformLabel(row.creator.platform)} · {row.link.relationship === "activated" ? `${row.link.creditsCharged} credits used` : "Not activated"}</p>
              </div>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Status</span>
                <select
                  className="field"
                  value={row.link.workflowStatus}
                  onChange={(event) => {
                    start(async () => {
                      await workflowAction(campaign.id, row.creator.id, event.target.value as WorkflowStatus)
                      router.refresh()
                    })
                  }}
                >
                  {WORKFLOW_STATUSES.map((status) => (
                    <option key={status.id} value={status.id}>{status.label}</option>
                  ))}
                </select>
              </label>
            </article>
          ))
        )}
      </section>

      {campaign.strategy ? (
        <section>
          <h2 className="text-3xl">Timeline</h2>
          <ol className="mt-4 grid gap-3">
            {campaign.strategy.campaignTimeline.phases.map((phase) => (
              <li key={phase.title} className="grid gap-1 border-l-2 border-copper pl-4">
                <p className="text-xs text-muted-foreground">{phase.day}</p>
                <p className="font-medium">{phase.title}</p>
                <p className="text-sm text-muted-foreground">{phase.detail}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  )
}
