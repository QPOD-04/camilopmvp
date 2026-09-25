import "server-only"

import { campaignEvent, productDb, ProductError, systemEvent, track } from "@/lib/product/core"
import { assertTransition, type Lifecycle } from "@/lib/product/states"

export async function listAiRuns() {
  const supabase = await productDb()
  const result = await supabase.from("ai_runs").select("*").order("created_at", { ascending: false }).limit(80)
  return (result.data ?? []) as Record<string, unknown>[]
}

export async function listSystemEvents() {
  const supabase = await productDb()
  const result = await supabase.from("system_events").select("*").order("created_at", { ascending: false }).limit(80)
  return (result.data ?? []) as Record<string, unknown>[]
}

export async function listPayouts() {
  const supabase = await productDb()
  const result = await supabase.from("payouts").select("*").order("created_at", { ascending: false }).limit(100)
  return (result.data ?? []) as Record<string, unknown>[]
}

export async function listDisputes() {
  const supabase = await productDb()
  const result = await supabase.from("disputes").select("*").order("created_at", { ascending: false }).limit(80)
  return (result.data ?? []) as Record<string, unknown>[]
}

export async function listMergeReviews() {
  const supabase = await productDb()
  const open = await supabase.from("creator_merge_reviews").select("*").order("created_at", { ascending: false }).limit(40)
  const candidates = await supabase.rpc("creator_duplicate_candidates")
  return {
    reviews: (open.data ?? []) as Record<string, unknown>[],
    candidates: (candidates.data ?? []) as Record<string, unknown>[],
    candidateError: candidates.error?.message ?? null,
  }
}

export async function decideMerge(adminId: string, leftId: string, rightId: string, action: "merge" | "keep_separate" | "cancel", canonicalId?: string) {
  const supabase = await productDb()
  if (action === "merge") {
    const canonical = canonicalId || leftId
    const duplicate = canonical === leftId ? rightId : leftId
    const merged = await supabase.rpc("merge_creator_records", {
      p_canonical: canonical,
      p_duplicate: duplicate,
    })
    if (merged.error) throw new ProductError(merged.error.message || "Merge failed.")
    await supabase.from("creator_merge_reviews").insert({
      left_creator_id: leftId,
      right_creator_id: rightId,
      status: "merged",
      canonical_id: canonical,
      decided_by: adminId,
      decided_at: new Date().toISOString(),
    })
    await track(supabase, { userId: adminId, role: "admin", name: "creator_merged", entityType: "creator", entityId: canonical, metadata: { duplicate } })
    return merged.data
  }
  await supabase.from("creator_merge_reviews").insert({
    left_creator_id: leftId,
    right_creator_id: rightId,
    status: action === "keep_separate" ? "kept_separate" : "cancelled",
    decided_by: adminId,
    decided_at: new Date().toISOString(),
  })
}

export async function processPayout(adminId: string, payoutId: string, status: "approved" | "processing" | "paid" | "failed", reference: string) {
  const supabase = await productDb()
  const existing = await supabase.from("payouts").select("*").eq("id", payoutId).maybeSingle()
  if (!existing.data) throw new ProductError("Payout not found.")
  const current = String((existing.data as { status: string }).status)
  const allowed: Record<string, string[]> = {
    owed: ["approved", "failed"],
    approved: ["processing", "failed"],
    processing: ["paid", "failed"],
    paid: [],
    failed: ["owed"],
  }
  if (!allowed[current]?.includes(status)) throw new ProductError(`Cannot move a payout from ${current} to ${status}.`)
  if (status === "paid" && !reference.trim()) throw new ProductError("A payment reference is required when marking a payout paid.")
  const updated = await supabase
    .from("payouts")
    .update({
      status,
      reference: reference.trim() || (existing.data as { reference?: string }).reference,
      processed_by: adminId,
      processed_at: new Date().toISOString(),
    })
    .eq("id", payoutId)
    .eq("status", current)
  if (updated.error) throw new ProductError("Could not update the payout.")
  const userId = (existing.data as { user_id?: string } | null)?.user_id
  if (userId) {
    await supabase.from("notifications").insert({
      user_id: userId,
      title: `Payout ${status}`,
      body: reference.trim() ? `Reference ${reference.trim()}` : `Your payout is now ${status}.`,
      href: "/creator/performance",
      kind: "payment",
      email_status: process.env.RESEND_API_KEY ? "queued" : "skipped",
      dedupe_key: `payout-${payoutId}-${status}`,
    })
  }
  await track(supabase, { userId: adminId, role: "admin", name: "payout_approved", entityType: "payout", entityId: payoutId, metadata: { status } })
}

export async function resolveDispute(adminId: string, disputeId: string, status: "resolved" | "dismissed", resolution: string) {
  const supabase = await productDb()
  const updated = await supabase
    .from("disputes")
    .update({
      status,
      resolution: resolution.trim(),
      resolved_by: adminId,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", disputeId)
  if (updated.error) throw new ProductError("Could not resolve the dispute.")
}

export async function moderateEntity(adminId: string, kind: "creator" | "brand" | "campaign", id: string, action: "deactivate" | "reactivate", reason: string) {
  const supabase = await productDb()
  if (kind === "creator") {
    const status = action === "deactivate" ? "archived" : "active"
    await supabase.from("creators").update({ status }).eq("id", id)
  } else if (kind === "brand") {
    await supabase
      .from("brands")
      .update({ deactivated_at: action === "deactivate" ? new Date().toISOString() : null, updated_at: new Date().toISOString() })
      .eq("id", id)
  } else {
    const campaign = await supabase.from("campaigns").select("lifecycle").eq("id", id).maybeSingle()
    const from = String((campaign.data as { lifecycle?: string } | null)?.lifecycle ?? "draft") as Lifecycle
    if (action === "deactivate") {
      assertTransition(from, "cancelled")
      await supabase.from("campaigns").update({ lifecycle: "cancelled", updated_at: new Date().toISOString() }).eq("id", id)
      await campaignEvent(supabase, { campaignId: id, actorId: adminId, actorRole: "admin", action: "moderated", oldState: from, newState: "cancelled", reason })
    } else {
      await supabase.from("campaigns").update({ lifecycle: from === "cancelled" ? from : "paused", updated_at: new Date().toISOString() }).eq("id", id)
    }
  }
  await systemEvent(supabase, { kind: "moderation", source: "admin", message: `${kind} ${id} ${action}`, detail: { reason, adminId } })
}

export async function adminCampaignLifecycle() {
  const supabase = await productDb()
  const [campaigns, applications, submissions, publications, affiliate, clipping, payouts] = await Promise.all([
    supabase.from("campaigns").select("id, name, lifecycle, product_type, user_id, updated_at").order("updated_at", { ascending: false }).limit(80),
    supabase.from("campaign_applications").select("id, campaign_id, status, created_at").order("created_at", { ascending: false }).limit(40),
    supabase.from("content_submissions").select("id, campaign_id, stage, status, submitted_at").order("submitted_at", { ascending: false }).limit(40),
    supabase.from("publications").select("id, campaign_id, status, post_url, created_at").order("created_at", { ascending: false }).limit(40),
    supabase.from("affiliate_conversions").select("id, kind, commission, created_at").order("created_at", { ascending: false }).limit(40),
    supabase.from("clipping_jobs").select("id, title, status, created_at").order("created_at", { ascending: false }).limit(40),
    supabase.from("payouts").select("id, status, amount, currency, created_at").order("created_at", { ascending: false }).limit(40),
  ])
  return {
    campaigns: (campaigns.data ?? []) as Record<string, unknown>[],
    applications: (applications.data ?? []) as Record<string, unknown>[],
    submissions: (submissions.data ?? []) as Record<string, unknown>[],
    publications: (publications.data ?? []) as Record<string, unknown>[],
    affiliate: (affiliate.data ?? []) as Record<string, unknown>[],
    clipping: (clipping.data ?? []) as Record<string, unknown>[],
    payouts: (payouts.data ?? []) as Record<string, unknown>[],
  }
}

export async function analyticsEventCounts() {
  const supabase = await productDb()
  const result = await supabase.from("analytics_events").select("name")
  const counts = new Map<string, number>()
  for (const row of result.data ?? []) {
    const name = String((row as { name: string }).name)
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
}
