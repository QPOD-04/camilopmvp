import "server-only"

import { notify, once, productDb, ProductError, remember, track } from "@/lib/product/core"
import { creatorIdForUser } from "@/lib/product/workflow"

export async function createClippingJob(
  userId: string,
  input: {
    title: string
    description: string
    sourceUrl: string
    requirements: string
    examples: string
    clipsDesired: number
    payoutAmount: number
    currency: string
    deadline: string
    platforms: string[]
    approvalCriteria: string
    campaignId?: string | null
  }
) {
  const supabase = await productDb()
  const inserted = await supabase
    .from("clipping_jobs")
    .insert({
      brand_user_id: userId,
      campaign_id: input.campaignId ?? null,
      title: input.title.trim() || "Untitled clipping job",
      description: input.description,
      source_url: input.sourceUrl,
      requirements: input.requirements,
      examples: input.examples,
      clips_desired: input.clipsDesired || 1,
      payout_amount: input.payoutAmount,
      currency: input.currency,
      deadline: input.deadline || null,
      platforms: input.platforms,
      approval_criteria: input.approvalCriteria,
      status: "open",
    })
    .select("id")
    .maybeSingle()
  if (inserted.error || !inserted.data) throw new ProductError("Could not create the clipping job.")
  const id = String((inserted.data as { id: string }).id)
  await track(supabase, { userId, role: "brand", name: "clipping_application", entityType: "clipping_job", entityId: id, metadata: { created: true } })
  return id
}

export async function listOpenClippingJobs() {
  const supabase = await productDb()
  const result = await supabase.from("clipping_jobs").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(50)
  if (result.error) throw new ProductError("Could not load clipping jobs.")
  return (result.data ?? []) as Record<string, unknown>[]
}

export async function listBrandClippingJobs(userId: string) {
  const supabase = await productDb()
  const jobs = await supabase.from("clipping_jobs").select("*").eq("brand_user_id", userId).order("created_at", { ascending: false })
  if (jobs.error) throw new ProductError("Could not load clipping jobs.")
  const ids = (jobs.data ?? []).map((row) => String((row as { id: string }).id))
  const [applications, submissions, payouts] = await Promise.all([
    ids.length ? supabase.from("clipping_applications").select("*").in("job_id", ids) : { data: [] },
    ids.length ? supabase.from("clipping_submissions").select("*").in("job_id", ids) : { data: [] },
    ids.length ? supabase.from("payouts").select("*").eq("source_type", "clipping") : { data: [] },
  ])
  return {
    jobs: (jobs.data ?? []) as Record<string, unknown>[],
    applications: (applications.data ?? []) as Record<string, unknown>[],
    submissions: (submissions.data ?? []) as Record<string, unknown>[],
    payouts: (payouts.data ?? []).filter((row) => ids.includes(String((row as { source_id: string }).source_id))) as Record<string, unknown>[],
  }
}

export async function listCreatorClipping(userId: string) {
  const creatorId = await creatorIdForUser(userId).catch(() => null)
  const supabase = await productDb()
  const open = await supabase.from("clipping_jobs").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(40)
  if (!creatorId) return { open: (open.data ?? []) as Record<string, unknown>[], applications: [], submissions: [], payouts: [] }
  const [applications, submissions, payouts] = await Promise.all([
    supabase.from("clipping_applications").select("*").eq("creator_id", creatorId),
    supabase.from("clipping_submissions").select("*").eq("creator_id", creatorId),
    supabase.from("payouts").select("*").eq("creator_id", creatorId).eq("source_type", "clipping"),
  ])
  return {
    open: (open.data ?? []) as Record<string, unknown>[],
    applications: (applications.data ?? []) as Record<string, unknown>[],
    submissions: (submissions.data ?? []) as Record<string, unknown>[],
    payouts: (payouts.data ?? []) as Record<string, unknown>[],
  }
}

export async function applyToClippingJob(userId: string, jobId: string, message: string) {
  const creatorId = await creatorIdForUser(userId)
  const supabase = await productDb()
  const key = `clip-apply-${jobId}-${creatorId}`
  const gate = await once(supabase, key, userId, "clip_apply", jobId)
  if (gate.replay) return gate.result
  const inserted = await supabase.from("clipping_applications").insert({
    job_id: jobId,
    creator_id: creatorId,
    user_id: userId,
    message: message.trim(),
    status: "applied",
  })
  if (inserted.error) {
    if (/unique|duplicate/i.test(inserted.error.message)) {
      await remember(supabase, key, { applied: false, reason: "duplicate" })
      return { applied: false, reason: "duplicate" }
    }
    throw new ProductError("Could not apply for this job.")
  }
  const job = await supabase.from("clipping_jobs").select("brand_user_id, title").eq("id", jobId).maybeSingle()
  const brandUser = (job.data as { brand_user_id?: string } | null)?.brand_user_id
  if (brandUser) {
    await notify(supabase, {
      userId: brandUser,
      title: "Clipping application",
      body: `A creator applied to ${(job.data as { title?: string }).title ?? "a clipping job"}.`,
      href: "/brand/clipping",
      dedupeKey: `clip-app-${jobId}-${creatorId}`,
    })
  }
  await track(supabase, { userId, role: "creator", name: "clipping_application", entityType: "clipping_job", entityId: jobId })
  const result = { applied: true }
  await remember(supabase, key, result)
  return result
}

export async function decideClippingApplication(userId: string, applicationId: string, decision: "approved" | "rejected") {
  const supabase = await productDb()
  const application = await supabase.from("clipping_applications").select("*").eq("id", applicationId).maybeSingle()
  if (!application.data) throw new ProductError("Application not found.")
  const job = await supabase.from("clipping_jobs").select("*").eq("id", (application.data as { job_id: string }).job_id).maybeSingle()
  if (!job.data || String((job.data as { brand_user_id: string }).brand_user_id) !== userId) {
    throw new ProductError("Job not found.")
  }
  await supabase.from("clipping_applications").update({ status: decision }).eq("id", applicationId)
  const creator = await supabase.from("creators").select("account_user_id").eq("id", (application.data as { creator_id: string }).creator_id).maybeSingle()
  const accountId = (creator.data as { account_user_id?: string } | null)?.account_user_id
  if (accountId) {
    await notify(supabase, {
      userId: accountId,
      title: decision === "approved" ? "Clipping job approved" : "Clipping application rejected",
      body: String((job.data as { title?: string }).title ?? "Clipping job"),
      href: "/creator/clipping",
      dedupeKey: `clip-dec-${applicationId}-${decision}`,
    })
  }
}

export async function submitClip(userId: string, jobId: string, input: { url: string; notes: string; storagePath: string }) {
  const creatorId = await creatorIdForUser(userId)
  const supabase = await productDb()
  const approved = await supabase
    .from("clipping_applications")
    .select("id")
    .eq("job_id", jobId)
    .eq("creator_id", creatorId)
    .eq("status", "approved")
    .maybeSingle()
  if (!approved.data) throw new ProductError("You can submit only after the brand approves your application.")
  const latest = await supabase
    .from("clipping_submissions")
    .select("version")
    .eq("job_id", jobId)
    .eq("creator_id", creatorId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle()
  const version = latest.data ? Number((latest.data as { version: number }).version) + 1 : 1
  const inserted = await supabase.from("clipping_submissions").insert({
    job_id: jobId,
    creator_id: creatorId,
    version,
    url: input.url.trim(),
    notes: input.notes.trim(),
    storage_path: input.storagePath || null,
    status: "pending",
  })
  if (inserted.error) throw new ProductError("Could not submit the clip.")
  const job = await supabase.from("clipping_jobs").select("brand_user_id, title").eq("id", jobId).maybeSingle()
  const brandUser = (job.data as { brand_user_id?: string } | null)?.brand_user_id
  if (brandUser) {
    await notify(supabase, {
      userId: brandUser,
      title: "Clip submitted",
      body: `${(job.data as { title?: string }).title ?? "A job"} received version ${version}.`,
      href: "/brand/clipping",
      dedupeKey: `clip-sub-${jobId}-${creatorId}-${version}`,
    })
  }
  await track(supabase, { userId, role: "creator", name: "clipping_submission", entityType: "clipping_job", entityId: jobId, metadata: { version } })
}

export async function reviewClip(userId: string, submissionId: string, decision: "approved" | "changes_requested" | "rejected", feedback: string) {
  const supabase = await productDb()
  const submission = await supabase.from("clipping_submissions").select("*").eq("id", submissionId).maybeSingle()
  if (!submission.data) throw new ProductError("Submission not found.")
  const job = await supabase.from("clipping_jobs").select("*").eq("id", (submission.data as { job_id: string }).job_id).maybeSingle()
  if (!job.data || String((job.data as { brand_user_id: string }).brand_user_id) !== userId) {
    throw new ProductError("Job not found.")
  }
  await supabase.from("clipping_reviews").insert({
    submission_id: submissionId,
    reviewer_id: userId,
    decision,
    feedback: feedback.trim(),
  })
  await supabase.from("clipping_submissions").update({ status: decision }).eq("id", submissionId)
  if (decision === "approved") {
    const payout = await supabase.from("payouts").insert({
      creator_id: (submission.data as { creator_id: string }).creator_id,
      source_type: "clipping",
      source_id: submissionId,
      amount: Number((job.data as { payout_amount: number }).payout_amount),
      currency: String((job.data as { currency?: string }).currency ?? "INR"),
      status: "owed",
    })
    if (payout.error && !/unique|duplicate/i.test(payout.error.message)) {
      throw new ProductError("Clip approved, but the payout ledger could not be written.")
    }
  }
  const creator = await supabase.from("creators").select("account_user_id").eq("id", (submission.data as { creator_id: string }).creator_id).maybeSingle()
  const accountId = (creator.data as { account_user_id?: string } | null)?.account_user_id
  if (accountId) {
    await notify(supabase, {
      userId: accountId,
      title: decision === "approved" ? "Clip approved" : decision === "changes_requested" ? "Clip changes requested" : "Clip rejected",
      body: feedback.trim() || String((job.data as { title?: string }).title ?? "Clipping job"),
      href: "/creator/clipping",
      dedupeKey: `clip-rev-${submissionId}-${decision}`,
    })
  }
  await track(supabase, { userId, role: "brand", name: "clipping_approval", entityType: "clipping_submission", entityId: submissionId, metadata: { decision } })
}
