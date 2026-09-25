import { requireBrandReady } from "@/lib/auth"
import { listBrandClippingJobs } from "@/lib/product/clipping"
import {
  createClippingJobAction,
  decideClippingApplicationAction,
  reviewClipAction,
} from "@/lib/actions/product"
import { EmptyState, Field, PageHeader, Section } from "@/components/camilot/bits"
import { ActionButton, ActionForm } from "@/components/camilot/product/forms"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Clipping" }

export default async function BrandClippingPage() {
  const user = await requireBrandReady()
  const data = await listBrandClippingJobs(user.id)
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Clipping" title="Clipping jobs" description="Create a job, review applications, approve clips. Payouts are ledger entries, not bank transfers." />
      <Section title="Create a job">
        <ActionForm label="Create job" action={(form) => createClippingJobAction(form)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title">
              <Input name="title" required />
            </Field>
            <Field label="Payout">
              <Input name="payoutAmount" type="number" required />
            </Field>
            <Field label="Source URL">
              <Input name="sourceUrl" />
            </Field>
            <Field label="Clips desired">
              <Input name="clipsDesired" type="number" defaultValue="1" />
            </Field>
            <Field label="Deadline">
              <Input name="deadline" type="date" />
            </Field>
            <Field label="Currency">
              <Input name="currency" defaultValue="INR" />
            </Field>
          </div>
          <Textarea name="description" placeholder="Description" />
          <Textarea name="requirements" placeholder="Requirements" />
          <Textarea name="examples" placeholder="Examples" />
          <Textarea name="approvalCriteria" placeholder="Approval criteria" />
        </ActionForm>
      </Section>
      <Section title="Active jobs">
        {data.jobs.length === 0 ? (
          <EmptyState title="No clipping jobs yet." body="Create a job above. Nothing is listed until you do." />
        ) : (
          <ul className="grid gap-4">
            {data.jobs.map((job) => (
              <li key={String(job.id)} className="rounded-xl border border-border p-4">
                <p className="font-medium">{String(job.title)}</p>
                <p className="text-sm text-muted-foreground">{String(job.status)} · {String(job.payout_amount)} {String(job.currency)}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Applications">
        {data.applications.length === 0 ? (
          <p className="text-sm text-muted-foreground">No creator applications yet.</p>
        ) : (
          <ul className="grid gap-3">
            {data.applications.map((row) => (
              <li key={String(row.id)} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3">
                <span className="text-sm">
                  {String(row.status)} · {String(row.message || "No message")}
                </span>
                {row.status === "applied" ? (
                  <div className="flex gap-2">
                    <ActionButton label="Approve" action={() => decideClippingApplicationAction(String(row.id), "approved")} />
                    <ActionButton label="Reject" action={() => decideClippingApplicationAction(String(row.id), "rejected")} />
                  </div>
                ) : (
                  <Badge variant="secondary">{String(row.status)}</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Submissions">
        {data.submissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No clip submissions yet.</p>
        ) : (
          <ul className="grid gap-4">
            {data.submissions.map((row) => (
              <li key={String(row.id)} className="rounded-xl border border-border p-4">
                <p className="text-sm font-medium">
                  v{String(row.version)} · {String(row.status)}
                </p>
                <a className="text-sm underline" href={String(row.url || "#")}>
                  {String(row.url || "No URL")}
                </a>
                {row.status === "pending" ? (
                  <ActionForm
                    label="Decide"
                    action={(form) => {
                      const decision = String(form.get("decision") || "approved") as "approved" | "changes_requested" | "rejected"
                      return reviewClipAction(String(row.id), decision, form)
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
    </div>
  )
}
