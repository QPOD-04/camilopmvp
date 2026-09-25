"use client"

import { ActionButton, ActionForm } from "@/components/camilot/product/forms"
import {
  activateCreatorAction,
  acknowledgeBriefAction,
  approveStrategyAction,
  completeCampaignAction,
  decideApplicationAction,
  finalizeTermsAction,
  generateStrategyAction,
  inviteCreatorAction,
  proposeTermsAction,
  recordMetricsAction,
  respondToInvitationAction,
  reviewContentAction,
  saveAffiliateSettingsAction,
  schedulePublicationAction,
  sendBriefAction,
  sendNegotiationMessageAction,
  submitContentAction,
  verifyPublicationAction,
  withdrawApplicationAction,
  applyToCampaignAction,
} from "@/lib/actions/product"
import { lifecycleLabel, NEXT_ACTION, type Lifecycle } from "@/lib/product/states"

type ProductCampaign = {
  id: string
  lifecycle: Lifecycle
  productType: "influencer" | "affiliate" | "clipping"
  description: string
  productService: string
  platforms: string[]
  deliverables: string
  primaryGoal: string
  currency: string
  compensationAmount: number | null
}
import { Field, Notice, Panel, Section } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { formatMoney } from "@/lib/format"

const STEPS: Lifecycle[] = [
  "draft",
  "strategy_generated",
  "strategy_approved",
  "creator_selection",
  "negotiation",
  "finalized",
  "brief_sent",
  "script_review",
  "raw_video_review",
  "final_video_review",
  "scheduled",
  "published",
  "completed",
]

export function LifecycleRail({ current }: { current: Lifecycle }) {
  const index = STEPS.indexOf(current)
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
      {STEPS.map((step, i) => (
        <li
          key={step}
          className={`rounded-lg border px-2.5 py-2 text-[0.6875rem] leading-4 ${
            step === current ? "border-coral bg-coral/10 font-medium" : i < index ? "border-border bg-surface-sunken" : "border-border text-subtle"
          }`}
        >
          {lifecycleLabel(step)}
        </li>
      ))}
    </ol>
  )
}

function nameOf(creators: Record<string, unknown>[], id: string) {
  const row = creators.find((item) => String(item.id) === id)
  return String(row?.name ?? "Creator")
}

export function BrandCampaignWorkspace({
  campaign,
  strategies,
  creators,
  applications,
  briefs,
  submissions,
  publications,
  events,
  metrics,
  affiliate,
  publicCreators,
  planner,
}: {
  campaign: ProductCampaign
  strategies: Record<string, unknown>[]
  creators: Record<string, unknown>[]
  applications: Record<string, unknown>[]
  briefs: Record<string, unknown>[]
  submissions: Record<string, unknown>[]
  publications: Record<string, unknown>[]
  events: Record<string, unknown>[]
  metrics: Record<string, unknown>[]
  affiliate: Record<string, unknown> | null
  publicCreators: Record<string, unknown>[]
  planner: string
}) {
  const latest = strategies[0] as Record<string, unknown> | undefined
  const payload = (latest?.payload ?? null) as Record<string, unknown> | null
  const summary = (payload?.campaignSummary ?? null) as Record<string, unknown> | null
  const profile = (payload?.creatorProfile ?? null) as Record<string, unknown> | null

  return (
    <div className="grid gap-10">
      <LifecycleRail current={campaign.lifecycle} />
      <Notice title={`Next: ${NEXT_ACTION[campaign.lifecycle]}`}>
        {campaign.productType.replaceAll("_", " ")} · {lifecycleLabel(campaign.lifecycle)}
      </Notice>

      <Section eyebrow="Strategy" title="Campaign strategy">
        {latest ? (
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">
              Version {String(latest.version)} · {String(latest.status)} · {String(latest.provider ?? planner)}
              {payload && (payload as { fellBackToMock?: boolean }).fellBackToMock ? " (deterministic planner)" : ""}
            </p>
            {summary ? (
              <Panel>
                <p className="font-medium">{String(summary.primaryObjective ?? "")}</p>
                <p className="mt-2 text-sm text-muted-foreground">{String(summary.targetAudience ?? "")}</p>
                <p className="mt-2 text-sm">{String(summary.countDecision ?? "")}</p>
              </Panel>
            ) : (
              <p className="text-sm text-muted-foreground">Strategy payload is stored.</p>
            )}
            {profile ? (
              <div>
                <p className="text-sm font-medium">{String(profile.summary ?? "")}</p>
                <ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground">
                  {((profile.mustHaves as string[]) ?? []).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {latest.status !== "approved" ? (
              <div className="flex flex-wrap gap-2">
                <ActionButton label="Generate new version" action={() => generateStrategyAction(campaign.id)} />
                <ActionButton label="Approve strategy" variant="brand" action={() => approveStrategyAction(campaign.id)} />
              </div>
            ) : (
              <Badge variant="secondary">Approved</Badge>
            )}
          </div>
        ) : (
          <div className="grid gap-3">
            <p className="text-sm text-muted-foreground">No strategy yet.</p>
            <ActionButton label="Generate strategy" variant="brand" action={() => generateStrategyAction(campaign.id)} />
          </div>
        )}
      </Section>

      <Section eyebrow="Creators" title="Recommendations and shortlist">
        {creators.length === 0 ? (
          <p className="text-sm text-muted-foreground">No creator recommendations yet. Approve a strategy or browse the marketplace.</p>
        ) : (
          <ul className="grid gap-4">
            {creators.map((row) => {
              const id = String(row.creator_id)
              return (
                <li key={id} className="rounded-xl border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{nameOf(publicCreators, id)}</p>
                      <p className="text-xs text-muted-foreground">
                        {String(row.relationship)} · {String(row.workflow_status ?? "")}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {((row.match_reasons as string[]) ?? []).map((reason) => (
                          <Badge key={reason} variant="secondary">
                            {reason}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {row.relationship !== "activated" ? (
                        <>
                          <ActionForm
                            label="Invite"
                            action={(form) => inviteCreatorAction(campaign.id, id, form)}
                          >
                            <Input name="message" placeholder="Invitation note" />
                          </ActionForm>
                          <ActionButton
                            label="Activate"
                            variant="brand"
                            action={() => activateCreatorAction(campaign.id, id, crypto.randomUUID())}
                          />
                        </>
                      ) : (
                        <Badge>Activated</Badge>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <a className="mt-3 inline-block text-sm underline" href={`/brand/creators?campaign=${campaign.id}`}>
          Discover more creators
        </a>
      </Section>

      <Section eyebrow="Applications" title="Creator applications">
        {applications.length === 0 ? (
          <p className="text-sm text-muted-foreground">No creator applications yet.</p>
        ) : (
          <ul className="grid gap-3">
            {applications.map((row) => (
              <li key={String(row.id)} className="rounded-xl border border-border p-4">
                <p className="font-medium">{nameOf(publicCreators, String(row.creator_id))}</p>
                <p className="text-sm text-muted-foreground">{String(row.message || "No message")}</p>
                <p className="mt-1 text-xs">{String(row.status)}</p>
                {row.status === "applied" ? (
                  <div className="mt-3 flex gap-2">
                    <ActionButton label="Accept" action={() => decideApplicationAction(campaign.id, String(row.creator_id), "accepted")} />
                    <ActionButton label="Reject" action={() => decideApplicationAction(campaign.id, String(row.creator_id), "rejected")} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section eyebrow="Negotiation" title="Terms">
        {creators.filter((row) => row.relationship === "activated").length === 0 ? (
          <p className="text-sm text-muted-foreground">Activate a creator before negotiating.</p>
        ) : (
          creators
            .filter((row) => row.relationship === "activated")
            .map((row) => (
              <div key={String(row.creator_id)} className="grid gap-4 rounded-xl border border-border p-4">
                <p className="font-medium">{nameOf(publicCreators, String(row.creator_id))}</p>
                <ActionForm label="Send message" action={(form) => sendNegotiationMessageAction(campaign.id, String(row.creator_id), form)}>
                  <Textarea name="body" rows={3} required />
                </ActionForm>
                <ActionForm label="Propose terms" action={(form) => proposeTermsAction(campaign.id, String(row.creator_id), form)}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Rate">
                      <Input name="rate" type="number" />
                    </Field>
                    <Field label="Currency">
                      <Input name="currency" defaultValue={campaign.currency} />
                    </Field>
                    <Field label="Deliverables">
                      <Input name="deliverables" />
                    </Field>
                    <Field label="Timeline">
                      <Input name="timeline" />
                    </Field>
                    <Field label="Usage rights">
                      <Input name="usageRights" />
                    </Field>
                    <Field label="Revisions">
                      <Input name="revisions" type="number" />
                    </Field>
                    <Field label="Posting date">
                      <Input name="postingDate" type="date" />
                    </Field>
                  </div>
                </ActionForm>
                <ActionButton label="Finalize terms" variant="brand" action={() => finalizeTermsAction(campaign.id, String(row.creator_id))} />
              </div>
            ))
        )}
      </Section>

      <Section eyebrow="Brief" title="Campaign brief">
        {briefs.length ? (
          <ul className="grid gap-2 text-sm">
            {briefs.map((row) => (
              <li key={String(row.id)}>
                Sent {row.sent_at ? String(row.sent_at) : "—"}
                {row.acknowledged_at ? " · acknowledged" : " · waiting"}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No brief sent yet.</p>
        )}
        {creators
          .filter((row) => row.relationship === "activated")
          .map((row) => (
            <ActionForm
              key={String(row.creator_id)}
              label={`Send brief to ${nameOf(publicCreators, String(row.creator_id))}`}
              action={(form) => sendBriefAction(campaign.id, String(row.creator_id), form)}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Objective">
                  <Input name="objective" defaultValue={campaign.primaryGoal} />
                </Field>
                <Field label="Key message">
                  <Input name="keyMessage" />
                </Field>
                <Field label="Product information">
                  <Textarea name="productInformation" defaultValue={campaign.productService} />
                </Field>
                <Field label="Talking points">
                  <Textarea name="talkingPoints" />
                </Field>
                <Field label="Prohibited claims">
                  <Textarea name="prohibitedClaims" />
                </Field>
                <Field label="Deliverables">
                  <Textarea name="deliverables" defaultValue={campaign.deliverables} />
                </Field>
                <Field label="Content format">
                  <Input name="contentFormat" />
                </Field>
                <Field label="Platform">
                  <Input name="platform" defaultValue={campaign.platforms[0] ?? ""} />
                </Field>
                <Field label="CTA">
                  <Input name="cta" />
                </Field>
                <Field label="Deadline">
                  <Input name="deadline" type="date" />
                </Field>
                <Field label="Usage rights">
                  <Input name="usageRights" />
                </Field>
                <Field label="References">
                  <Textarea name="references" />
                </Field>
                <Field label="Guidelines">
                  <Textarea name="guidelines" />
                </Field>
              </div>
            </ActionForm>
          ))}
      </Section>

      <Section eyebrow="Content" title="Submissions and approvals">
        {submissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No content submissions yet.</p>
        ) : (
          <ul className="grid gap-4">
            {submissions.map((row) => (
              <li key={String(row.id)} className="rounded-xl border border-border p-4">
                <p className="font-medium">
                  {String(row.stage)} v{String(row.version)} · {String(row.status)}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm">{String(row.text_body || "File submitted")}</p>
                {row.status === "pending" ? (
                  <ActionForm
                    label="Record decision"
                    action={async (form) => {
                      const decision = String(form.get("decision") || "approved") as "approved" | "changes_requested" | "rejected"
                      return reviewContentAction(String(row.id), campaign.id, decision, form)
                    }}
                  >
                    <select name="decision" className="h-10 rounded-lg border border-border bg-surface px-3 text-sm">
                      <option value="approved">Approve</option>
                      <option value="changes_requested">Request changes</option>
                      <option value="rejected">Reject</option>
                    </select>
                    <Textarea name="feedback" placeholder="Feedback" />
                  </ActionForm>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section eyebrow="Publishing" title="Manual publication">
        <p className="text-sm text-muted-foreground">
          Instagram, YouTube, and TikTok publishing APIs are not configured. Creators enter a post URL. Camilot does not claim to have published the post.
        </p>
        {publications.length === 0 ? <p className="text-sm text-muted-foreground">No publication records yet.</p> : null}
        {publications.map((row) => (
          <div key={String(row.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
            <div>
              <p className="font-medium">{String(row.platform)}</p>
              <p className="text-sm text-muted-foreground">{String(row.post_url || "No URL yet")} · {String(row.status)}</p>
            </div>
            {row.status !== "verified" ? (
              <ActionButton
                label="Verify publication"
                action={() => verifyPublicationAction(campaign.id, String(row.creator_id), String(row.platform))}
              />
            ) : (
              <Badge>Verified</Badge>
            )}
          </div>
        ))}
        {creators
          .filter((row) => row.relationship === "activated")
          .map((row) => (
            <ActionForm
              key={`pub-${row.creator_id}`}
              label={`Record post for ${nameOf(publicCreators, String(row.creator_id))}`}
              action={(form) => schedulePublicationAction(campaign.id, String(row.creator_id), form)}
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <Input name="platform" placeholder="instagram" required />
                <Input name="scheduledFor" type="datetime-local" />
                <Input name="postUrl" placeholder="https://" />
              </div>
            </ActionForm>
          ))}
      </Section>

      <Section eyebrow="Analytics" title="Recorded performance">
        {metrics.length === 0 ? (
          <p className="text-sm text-muted-foreground">No performance data yet.</p>
        ) : (
          <ul className="grid gap-2 text-sm">
            {metrics.map((row) => (
              <li key={String(row.id)}>
                {String(row.platform || "—")} · views {String(row.views ?? "—")} · clicks {String(row.clicks ?? "—")} · source {String(row.source)}
              </li>
            ))}
          </ul>
        )}
        {creators
          .filter((row) => row.relationship === "activated")
          .map((row) => (
            <ActionForm
              key={`m-${row.creator_id}`}
              label={`Add measured metrics for ${nameOf(publicCreators, String(row.creator_id))}`}
              action={(form) => recordMetricsAction(campaign.id, String(row.creator_id), form)}
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <Input name="platform" placeholder="platform" />
                <Input name="views" placeholder="views" />
                <Input name="impressions" placeholder="impressions" />
                <Input name="clicks" placeholder="clicks" />
                <Input name="conversions" placeholder="conversions" />
              </div>
            </ActionForm>
          ))}
      </Section>

      {campaign.productType === "affiliate" ? (
        <Section eyebrow="Affiliate" title="Tracking">
          <ActionForm label="Save affiliate settings" action={(form) => saveAffiliateSettingsAction(campaign.id, form)}>
            <div className="grid gap-3 sm:grid-cols-2">
              <select name="model" defaultValue={String(affiliate?.model ?? "cpa")} className="h-10 rounded-lg border border-border bg-surface px-3 text-sm">
                <option value="cpa">CPA</option>
                <option value="cpi">CPI</option>
                <option value="cps">CPS</option>
              </select>
              <Input name="commissionValue" defaultValue={String(affiliate?.commission_value ?? "")} placeholder="Commission" />
              <Input name="currency" defaultValue={campaign.currency} />
              <select name="productKind" defaultValue={String(affiliate?.product_kind ?? "saas")} className="h-10 rounded-lg border border-border bg-surface px-3 text-sm">
                <option value="saas">SaaS</option>
                <option value="app">App</option>
                <option value="digital">Digital</option>
              </select>
              <Input name="destinationUrl" defaultValue={String(affiliate?.destination_url ?? "")} placeholder="https://destination" className="sm:col-span-2" />
            </div>
          </ActionForm>
        </Section>
      ) : null}

      <Section eyebrow="Complete" title="Close the campaign">
        <ActionButton label="Mark campaign completed" variant="brand" action={() => completeCampaignAction(campaign.id)} />
      </Section>

      <Section eyebrow="Audit" title="Campaign history">
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No events recorded yet.</p>
        ) : (
          <ul className="grid gap-2 text-sm">
            {events.map((row) => (
              <li key={String(row.id)} className="flex justify-between gap-3 border-b border-border py-2">
                <span>
                  {String(row.action)} {row.old_state ? `${row.old_state} → ${row.new_state}` : ""}
                </span>
                <span className="text-muted-foreground">{String(row.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}

export function CreatorCampaignWorkspace({
  campaign,
  brandName,
  briefs,
  submissions,
  invitations,
  applications,
  viewerCreatorId,
}: {
  campaign: ProductCampaign
  brandName: string
  briefs: Record<string, unknown>[]
  submissions: Record<string, unknown>[]
  invitations: Record<string, unknown>[]
  applications: Record<string, unknown>[]
  viewerCreatorId: string | null
}) {
  const invite = invitations.find((row) => String(row.creator_id) === viewerCreatorId)
  const application = applications.find((row) => String(row.creator_id) === viewerCreatorId)
  const brief = briefs.find((row) => !row.creator_id || String(row.creator_id) === viewerCreatorId)
  const mine = submissions.filter((row) => String(row.creator_id) === viewerCreatorId)

  return (
    <div className="grid gap-10">
      <LifecycleRail current={campaign.lifecycle} />
      <p className="text-sm text-muted-foreground">
        {brandName} · {campaign.productType} · {lifecycleLabel(campaign.lifecycle)}
      </p>
      <Section title="Opportunity">
        <p>{campaign.description || campaign.primaryGoal || "Campaign details shared by the brand."}</p>
        <p className="mt-2 text-sm text-muted-foreground">{campaign.deliverables || "Deliverables will appear when the brand shares them."}</p>
        {campaign.compensationAmount != null ? (
          <p className="mt-2 text-sm">{formatMoney(campaign.compensationAmount, campaign.currency === "USD" ? "USD" : "INR")}</p>
        ) : null}
      </Section>

      {invite && invite.status === "invited" ? (
        <Section title="Invitation">
          <p className="text-sm">{String(invite.message || "A brand invited you.")}</p>
          <div className="mt-3 flex gap-2">
            <ActionButton label="Accept" variant="brand" action={() => respondToInvitationAction(campaign.id, "accepted")} />
            <ActionButton label="Decline" action={() => respondToInvitationAction(campaign.id, "declined")} />
          </div>
        </Section>
      ) : null}

      {!application ? (
        <Section title="Apply">
          <ActionForm label="Submit application" action={(form) => applyToCampaignAction(campaign.id, form)}>
            <Textarea name="message" placeholder="Why you fit" />
            <Input name="proposedRate" placeholder="Proposed rate" />
            <Input name="proposedDeliverables" placeholder="Proposed deliverables" />
          </ActionForm>
        </Section>
      ) : application.status === "applied" ? (
        <Section title="Your application">
          <p className="text-sm">Applied. You can withdraw while it is still pending.</p>
          <ActionButton label="Withdraw" action={() => withdrawApplicationAction(campaign.id)} />
        </Section>
      ) : (
        <p className="text-sm">Application {String(application.status)}.</p>
      )}

      {brief ? (
        <Section title="Brief">
          <dl className="grid gap-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Objective</dt>
              <dd>{String(brief.objective || "—")}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Key message</dt>
              <dd>{String(brief.key_message || "—")}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Talking points</dt>
              <dd>{String(brief.talking_points || "—")}</dd>
            </div>
          </dl>
          {!brief.acknowledged_at ? <ActionButton label="Acknowledge brief" action={() => acknowledgeBriefAction(campaign.id)} /> : <Badge>Acknowledged</Badge>}
        </Section>
      ) : (
        <p className="text-sm text-muted-foreground">No brief received yet.</p>
      )}

      <Section title="Submit work">
        {(["script", "raw", "final"] as const).map((stage) => (
          <ActionForm key={stage} label={`Submit ${stage}`} action={(form) => submitContentAction(campaign.id, stage, form)}>
            <Textarea name="textBody" placeholder={`${stage} notes or script`} />
            <Input name="storagePath" placeholder="Storage path after upload" />
          </ActionForm>
        ))}
        {mine.length === 0 ? <p className="text-sm text-muted-foreground">No submissions yet.</p> : null}
        {mine.map((row) => (
          <p key={String(row.id)} className="text-sm">
            {String(row.stage)} v{String(row.version)} · {String(row.status)}
          </p>
        ))}
      </Section>

      {viewerCreatorId ? (
        <Section title="Publish">
          <ActionForm label="Record live post URL" action={(form) => schedulePublicationAction(campaign.id, viewerCreatorId, form)}>
            <Input name="platform" placeholder="instagram" required />
            <Input name="scheduledFor" type="datetime-local" />
            <Input name="postUrl" placeholder="https://" />
          </ActionForm>
        </Section>
      ) : null}
    </div>
  )
}
