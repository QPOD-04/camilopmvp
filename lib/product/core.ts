import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"
import { createSupabaseServer } from "@/lib/supabase/server"
import { createSupabaseAdmin } from "@/lib/supabase/admin"
import type { Lifecycle } from "@/lib/product/states"

export class ProductError extends Error {}

export async function productDb() {
  const supabase = await createSupabaseServer()
  if (!supabase) throw new ProductError("Supabase is not configured.")
  return supabase
}

export async function once(supabase: SupabaseClient, key: string, userId: string | null, action: string, resourceId: string) {
  const existing = await supabase.from("idempotency_keys").select("*").eq("key", key).maybeSingle()
  if (existing.data) return { replay: true as const, result: existing.data.result as Record<string, unknown> }
  const inserted = await supabase.from("idempotency_keys").insert({ key, user_id: userId, action, resource_id: resourceId })
  if (inserted.error) {
    const again = await supabase.from("idempotency_keys").select("*").eq("key", key).maybeSingle()
    if (again.data) return { replay: true as const, result: again.data.result as Record<string, unknown> }
    throw new ProductError("Could not start that action. Try again.")
  }
  return { replay: false as const, result: null }
}

export async function remember(supabase: SupabaseClient, key: string, result: Record<string, unknown>) {
  await supabase.from("idempotency_keys").update({ result }).eq("key", key)
}

export async function track(
  supabase: SupabaseClient,
  input: { userId?: string | null; role?: string; name: string; entityType?: string; entityId?: string; metadata?: Record<string, unknown> }
) {
  await supabase.from("analytics_events").insert({
    user_id: input.userId ?? null,
    role: input.role ?? null,
    name: input.name,
    entity_type: input.entityType ?? "",
    entity_id: input.entityId ?? "",
    metadata: input.metadata ?? {},
  })
}

export async function campaignEvent(
  supabase: SupabaseClient,
  input: {
    campaignId: string
    actorId?: string | null
    actorRole?: string
    action: string
    entityType?: string
    entityId?: string
    oldState?: string | null
    newState?: string | null
    reason?: string
    metadata?: Record<string, unknown>
  }
) {
  await supabase.from("campaign_events").insert({
    campaign_id: input.campaignId,
    actor_id: input.actorId ?? null,
    actor_role: input.actorRole ?? null,
    action: input.action,
    entity_type: input.entityType ?? "campaign",
    entity_id: input.entityId ?? input.campaignId,
    old_state: input.oldState ?? null,
    new_state: input.newState ?? null,
    reason: input.reason ?? null,
    metadata: input.metadata ?? {},
  })
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

/**
 * Creates an in-app notification and, when email is configured, emails it.
 *
 * The database decides who may be notified (public.can_notify): yourself, or the other
 * side of a campaign or clipping job you share. Email needs RESEND_API_KEY and the
 * service-role key, because one account cannot read another account's email address.
 */
export async function notify(
  supabase: SupabaseClient,
  input: { userId: string; title: string; body: string; href?: string; kind?: string; dedupeKey?: string }
) {
  const admin = createSupabaseAdmin()
  const canEmail = Boolean(process.env.RESEND_API_KEY && admin)
  const dedupeKey = input.dedupeKey ?? `auto-${crypto.randomUUID()}`
  const inserted = await supabase.from("notifications").insert({
    user_id: input.userId,
    title: input.title,
    body: input.body,
    href: input.href ?? "",
    kind: input.kind ?? "info",
    email_status: canEmail ? "queued" : "skipped",
    dedupe_key: dedupeKey,
  })
  if (inserted.error) {
    // A repeat of the same event is expected and already handled.
    if (!/duplicate|unique/i.test(inserted.error.message)) {
      console.error("[notify] could not create notification", inserted.error.message)
    }
    return
  }
  if (!canEmail || !admin) return

  let status: "sent" | "failed" = "failed"
  try {
    const user = await admin.from("users").select("email").eq("id", input.userId).maybeSingle()
    const email = (user.data as { email?: string } | null)?.email
    if (email) {
      const link = input.href ? `${process.env.APP_URL ?? ""}${input.href}` : ""
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM ?? "Camilot <noreply@camilot.app>",
          to: [email],
          subject: input.title,
          html: `<p>${escapeHtml(input.body)}</p>${link ? `<p><a href="${escapeHtml(link)}">Open in Camilot</a></p>` : ""}`,
        }),
      })
      status = response.ok ? "sent" : "failed"
      if (!response.ok) console.error("[email] Resend returned", response.status)
    } else {
      console.error("[email] no email address for notification recipient")
    }
  } catch (error) {
    console.error("[email]", error)
  }
  await admin
    .from("notifications")
    .update({ email_status: status })
    .eq("user_id", input.userId)
    .eq("dedupe_key", dedupeKey)
}

export async function systemEvent(
  supabase: SupabaseClient,
  input: { kind: string; severity?: "info" | "warning" | "error"; source?: string; message: string; detail?: Record<string, unknown> }
) {
  await supabase.from("system_events").insert({
    kind: input.kind,
    severity: input.severity ?? "info",
    source: input.source ?? "",
    message: input.message,
    detail: input.detail ?? {},
  })
}

export async function recordAiRun(
  supabase: SupabaseClient,
  input: {
    kind: string
    provider: string
    model?: string | null
    campaignId?: string | null
    actorId?: string | null
    success: boolean
    latencyMs?: number | null
    inputTokens?: number | null
    outputTokens?: number | null
    error?: string | null
  }
) {
  await supabase.from("ai_runs").insert({
    kind: input.kind,
    provider: input.provider,
    model: input.model ?? null,
    campaign_id: input.campaignId ?? null,
    actor_id: input.actorId ?? null,
    success: input.success,
    latency_ms: input.latencyMs ?? null,
    input_tokens: input.inputTokens ?? null,
    output_tokens: input.outputTokens ?? null,
    error: input.error ?? null,
  })
}

export function mapCampaign(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    brandId: String(row.brand_id),
    name: String(row.name ?? ""),
    status: String(row.status ?? "draft"),
    lifecycle: String(row.lifecycle ?? "draft") as Lifecycle,
    productType: (row.product_type as "influencer" | "affiliate" | "clipping") ?? "influencer",
    description: String(row.description ?? ""),
    productService: String(row.product_service ?? ""),
    platforms: (row.platforms as string[]) ?? [],
    categories: (row.categories as string[]) ?? [],
    niches: (row.niches as string[]) ?? [],
    contentTypes: (row.content_types as string[]) ?? [],
    deliverables: String(row.deliverables ?? ""),
    followerMin: row.follower_min == null ? null : Number(row.follower_min),
    followerMax: row.follower_max == null ? null : Number(row.follower_max),
    engagementMin: row.engagement_min == null ? null : Number(row.engagement_min),
    engagementMax: row.engagement_max == null ? null : Number(row.engagement_max),
    launchDate: row.launch_date ? String(row.launch_date) : "",
    additionalRequirements: String(row.additional_requirements ?? ""),
    creatorVisible: Boolean(row.creator_visible),
    applicationDeadline: row.application_deadline ? String(row.application_deadline) : "",
    compensationModel: String(row.compensation_model ?? "flat"),
    compensationAmount: row.compensation_amount == null ? null : Number(row.compensation_amount),
    primaryGoal: String(row.primary_goal ?? ""),
    budget: Number(row.budget ?? 0),
    currency: (row.currency === "USD" ? "USD" : "INR") as "INR" | "USD",
    requestedCreatorCount: row.requested_creator_count == null ? null : Number(row.requested_creator_count),
    creatorCountMode: row.creator_count_mode === "specified" ? "specified" : "recommend",
    audience: (row.audience ?? {}) as Record<string, unknown>,
    timing: (row.timing ?? {}) as Record<string, unknown>,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  }
}

export type ProductCampaign = ReturnType<typeof mapCampaign>
