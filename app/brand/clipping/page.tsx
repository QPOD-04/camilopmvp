import { requireBrandReady } from "@/lib/auth"
import { listBrandClippingJobs } from "@/lib/product/clipping"
import { EmptyState, PageHeader, Section } from "@/components/camilot/bits"
import { CreateClippingJobForm, DecideClippingButtons, ReviewClipForm } from "@/components/camilot/product/clip-actions"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Clipping" }

export default async function BrandClippingPage() {
  const user = await requireBrandReady()
  const data = await listBrandClippingJobs(user.id)
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Clipping" title="Clipping jobs" description="Create a job, review applications, approve clips. Payouts are ledger entries, not bank transfers." />
      <Section title="Create a job">
        <CreateClippingJobForm />
      </Section>
      <Section title="Active jobs">
        {data.jobs.length === 0 ? (
          <EmptyState title="No clipping jobs yet." body="Create a job above. Nothing is listed until you do." />
        ) : (
          <ul className="grid gap-4">
            {data.jobs.map((job) => (
              <li key={String(job.id)} className="rounded-xl border border-border p-4">
                <p className="font-medium">{String(job.title)}</p>
                <p className="text-sm text-muted-foreground">
                  {String(job.status)} · {String(job.payout_amount)} {String(job.currency)}
                </p>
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
                  <DecideClippingButtons applicationId={String(row.id)} />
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
                {row.status === "pending" ? <ReviewClipForm submissionId={String(row.id)} /> : null}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
