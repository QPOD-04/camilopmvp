"use client"

import {
  applyToClippingJobAction,
  createClippingJobAction,
  decideClippingApplicationAction,
  reviewClipAction,
  submitClipAction,
} from "@/lib/actions/product"
import { ActionButton, ActionForm } from "@/components/camilot/product/forms"
import { Field } from "@/components/camilot/bits"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

export function CreateClippingJobForm() {
  return (
    <ActionForm label="Create job" action={createClippingJobAction}>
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
  )
}

export function DecideClippingButtons({ applicationId }: { applicationId: string }) {
  return (
    <div className="flex gap-2">
      <ActionButton label="Approve" action={() => decideClippingApplicationAction(applicationId, "approved")} />
      <ActionButton label="Reject" action={() => decideClippingApplicationAction(applicationId, "rejected")} />
    </div>
  )
}

export function ReviewClipForm({ submissionId }: { submissionId: string }) {
  return (
    <ActionForm
      label="Decide"
      action={(form) => {
        const decision = String(form.get("decision") || "approved") as "approved" | "changes_requested" | "rejected"
        return reviewClipAction(submissionId, decision, form)
      }}
    >
      <select name="decision" className="h-10 rounded-lg border border-border bg-surface px-3 text-sm">
        <option value="approved">Approve</option>
        <option value="changes_requested">Request changes</option>
        <option value="rejected">Reject</option>
      </select>
      <Textarea name="feedback" placeholder="Feedback" />
    </ActionForm>
  )
}

export function ApplyToClipForm({ jobId }: { jobId: string }) {
  return (
    <ActionForm label="Apply" action={(form) => applyToClippingJobAction(jobId, form)}>
      <Textarea name="message" placeholder="Note to the brand" />
    </ActionForm>
  )
}

export function SubmitClipForm({ jobId }: { jobId: string }) {
  return (
    <ActionForm label="Submit clip" action={(form) => submitClipAction(jobId, form)}>
      <Input name="url" placeholder="https://clip" required />
      <Textarea name="notes" placeholder="Notes" />
      <Input name="storagePath" placeholder="Storage path" />
    </ActionForm>
  )
}
