import { requireAdmin } from "@/lib/auth"
import { listMergeReviews } from "@/lib/product/admin"
import { adminMergeAction } from "@/lib/actions/product"
import { EmptyState, Notice, PageHeader, Section } from "@/components/camilot/bits"
import { ActionForm } from "@/components/camilot/product/forms"

export const metadata = { title: "Creator merges" }

export default async function AdminMergesPage() {
  const admin = await requireAdmin()
  if (!admin) return null
  const data = await listMergeReviews()
  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Creators"
        title="Potential duplicates"
        description="Merge moves related campaign, affiliate, clipping, and performance rows onto the canonical record. History is kept."
      />
      {data.candidateError ? <Notice tone="warning">{data.candidateError}</Notice> : null}
      {data.candidates.length === 0 ? (
        <EmptyState title="No duplicate candidates right now." body="Candidates are pairs that share an email, handle, or name and country." />
      ) : (
        <ul className="grid gap-4">
          {data.candidates.map((row) => (
            <li key={`${row.left_id}-${row.right_id}`} className="rounded-xl border border-border p-4">
              <p className="text-sm font-medium">{String(row.reason)}</p>
              <p className="mt-2 text-sm">
                {String(row.left_name)} ({String(row.left_handle || "—")}) {String(row.left_email || "")}
              </p>
              <p className="text-sm">
                {String(row.right_name)} ({String(row.right_handle || "—")}) {String(row.right_email || "")}
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <ActionForm
                  label="Merge into first"
                  action={() => adminMergeAction(String(row.left_id), String(row.right_id), "merge", String(row.left_id))}
                />
                <ActionForm
                  label="Merge into second"
                  action={() => adminMergeAction(String(row.left_id), String(row.right_id), "merge", String(row.right_id))}
                />
                <ActionForm label="Keep separate" action={() => adminMergeAction(String(row.left_id), String(row.right_id), "keep_separate")} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Section title="Decisions">
        {data.reviews.length === 0 ? (
          <p className="text-sm text-muted-foreground">No merge decisions yet.</p>
        ) : (
          <ul className="grid gap-2 text-sm">
            {data.reviews.map((row) => (
              <li key={String(row.id)}>
                {String(row.status)} · {String(row.left_creator_id)} / {String(row.right_creator_id)}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
