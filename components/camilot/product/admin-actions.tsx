"use client"

import { adminMergeAction, adminPayoutAction, adminResolveDisputeAction } from "@/lib/actions/product"
import { ActionForm } from "@/components/camilot/product/forms"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

export function ResolveDisputeForm({ disputeId }: { disputeId: string }) {
  return (
    <ActionForm
      label="Resolve"
      action={(form) =>
        adminResolveDisputeAction(disputeId, String(form.get("status") || "resolved") as "resolved" | "dismissed", form)
      }
    >
      <select name="status" className="h-10 rounded-lg border border-border bg-surface px-3 text-sm">
        <option value="resolved">Resolve</option>
        <option value="dismissed">Dismiss</option>
      </select>
      <Textarea name="resolution" placeholder="Resolution" />
    </ActionForm>
  )
}

export function UpdatePayoutForm({ payoutId }: { payoutId: string }) {
  return (
    <ActionForm
      label="Update status"
      action={(form) =>
        adminPayoutAction(payoutId, String(form.get("status") || "approved") as "approved" | "processing" | "paid" | "failed", form)
      }
    >
      <select name="status" className="h-10 rounded-lg border border-border bg-surface px-3 text-sm">
        <option value="approved">Approved</option>
        <option value="processing">Processing</option>
        <option value="paid">Paid</option>
        <option value="failed">Failed</option>
      </select>
      <Input name="reference" placeholder="Transaction reference" />
    </ActionForm>
  )
}

export function MergeCandidateActions({
  leftId,
  rightId,
}: {
  leftId: string
  rightId: string
}) {
  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-3">
      <ActionForm label="Merge into first" action={() => adminMergeAction(leftId, rightId, "merge", leftId)} />
      <ActionForm label="Merge into second" action={() => adminMergeAction(leftId, rightId, "merge", rightId)} />
      <ActionForm label="Keep separate" action={() => adminMergeAction(leftId, rightId, "keep_separate")} />
    </div>
  )
}
