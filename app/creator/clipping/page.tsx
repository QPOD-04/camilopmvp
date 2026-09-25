import { requireCreatorReady } from "@/lib/auth"
import { listCreatorClipping } from "@/lib/product/clipping"
import { applyToClippingJobAction, submitClipAction } from "@/lib/actions/product"
import { EmptyState, PageHeader, Section } from "@/components/camilot/bits"
import { ActionForm } from "@/components/camilot/product/forms"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Clipping" }

export default async function CreatorClippingPage() {
  const user = await requireCreatorReady()
  const data = await listCreatorClipping(user.id)
  const approved = new Set(
    data.applications.filter((row) => row.status === "approved").map((row) => String(row.job_id))
  )
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Clipping" title="Clipping" description="Available jobs, your applications, submissions, and ledger earnings." />
      <Section title="Available jobs">
        {data.open.length === 0 ? (
          <EmptyState title="No clipping jobs yet." body="Open jobs from brands will appear here." />
        ) : (
          <ul className="grid gap-4">
            {data.open.map((job) => (
              <li key={String(job.id)} className="rounded-xl border border-border p-4">
                <p className="font-medium">{String(job.title)}</p>
                <p className="text-sm text-muted-foreground">{String(job.description || "")}</p>
                <p className="mt-1 text-sm">
                  {String(job.payout_amount)} {String(job.currency)}
                </p>
                <ActionForm label="Apply" action={(form) => applyToClippingJobAction(String(job.id), form)}>
                  <Textarea name="message" placeholder="Note to the brand" />
                </ActionForm>
                {approved.has(String(job.id)) ? (
                  <ActionForm label="Submit clip" action={(form) => submitClipAction(String(job.id), form)}>
                    <Input name="url" placeholder="https://clip" required />
                    <Textarea name="notes" placeholder="Notes" />
                    <Input name="storagePath" placeholder="Storage path" />
                  </ActionForm>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Your applications">
        {data.applications.length === 0 ? (
          <p className="text-sm text-muted-foreground">No applications yet.</p>
        ) : (
          <ul className="grid gap-2">
            {data.applications.map((row) => (
              <li key={String(row.id)} className="flex justify-between gap-3 text-sm">
                <span>{String(row.message || "Application")}</span>
                <Badge variant="secondary">{String(row.status)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Earnings">
        {data.payouts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No clipping payouts yet.</p>
        ) : (
          <ul className="grid gap-2 text-sm">
            {data.payouts.map((row) => (
              <li key={String(row.id)}>
                {String(row.amount)} {String(row.currency)} · {String(row.status)}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
