import "server-only"

import { notify, once, productDb, ProductError, remember, track } from "@/lib/product/core"
import { createSupabaseAdmin } from "@/lib/supabase/admin"

function codeFor(campaignId: string, creatorId: string) {
  return `cam-${campaignId.slice(0, 8)}-${creatorId.slice(0, 8)}-${Math.random().toString(36).slice(2, 8)}`
}

export async function upsertAffiliateSettings(
  userId: string,
  campaignId: string,
  input: { model: "cpa" | "cpi" | "cps"; commissionValue: number; currency: string; productKind: "digital" | "app" | "saas"; destinationUrl: string }
) {
  const supabase = await productDb()
  const campaign = await supabase.from("campaigns").select("user_id").eq("id", campaignId).maybeSingle()
  if (!campaign.data || String((campaign.data as { user_id: string }).user_id) !== userId) {
    throw new ProductError("Campaign not found.")
  }
  const saved = await supabase.from("affiliate_campaigns").upsert({
    campaign_id: campaignId,
    model: input.model,
    commission_value: input.commissionValue,
    currency: input.currency,
    product_kind: input.productKind,
    destination_url: input.destinationUrl.trim(),
  })
  if (saved.error) throw new ProductError("Could not save affiliate settings.")
}

export async function ensureAffiliateLink(_userId: string, campaignId: string, creatorId: string) {
  const supabase = await productDb()
  const affiliate = await supabase.from("affiliate_campaigns").select("*").eq("campaign_id", campaignId).maybeSingle()
  if (!affiliate.data) return null
  const existing = await supabase.from("affiliate_links").select("*").eq("campaign_id", campaignId).eq("creator_id", creatorId).maybeSingle()
  if (existing.data) return existing.data as Record<string, unknown>
  const code = codeFor(campaignId, creatorId)
  const inserted = await supabase.from("affiliate_links").insert({ campaign_id: campaignId, creator_id: creatorId, code }).select("*").maybeSingle()
  if (inserted.error) {
    const again = await supabase.from("affiliate_links").select("*").eq("campaign_id", campaignId).eq("creator_id", creatorId).maybeSingle()
    if (again.data) return again.data as Record<string, unknown>
    throw new ProductError("Could not create a tracking link.")
  }
  return inserted.data as Record<string, unknown>
}

export async function recordAffiliateClick(code: string, idempotencyKey?: string) {
  const supabase = await productDb()
  const result = await supabase.rpc("record_affiliate_click", { p_code: code, p_key: idempotencyKey ?? null })
  const payload = (result.data ?? {}) as { ok?: boolean; destination?: string; duplicate?: boolean; reason?: string }
  if (result.error || !payload.ok) return { ok: false as const, reason: payload.reason ?? "failed" }
  return { ok: true as const, duplicate: Boolean(payload.duplicate), destination: String(payload.destination ?? "") }
}

export async function recordAffiliateConversion(input: {
  code: string
  kind: "registration" | "install" | "sale"
  revenue: number | null
  idempotencyKey: string
  actorId?: string
}) {
  const supabase = input.actorId ? await productDb() : createSupabaseAdmin()
  if (!supabase) throw new ProductError("Conversion ingest needs a signed-in brand or SUPABASE_SERVICE_ROLE_KEY.")
  const gate = await once(supabase, `aff-conv-${input.idempotencyKey}`, input.actorId ?? null, "affiliate_conversion", input.code)
  if (gate.replay) return gate.result
  const link = await supabase.from("affiliate_links").select("*").eq("code", input.code).maybeSingle()
  if (!link.data) throw new ProductError("Unknown tracking code.")
  const settings = await supabase.from("affiliate_campaigns").select("*").eq("campaign_id", (link.data as { campaign_id: string }).campaign_id).maybeSingle()
  if (!settings.data) throw new ProductError("This campaign is not an affiliate campaign.")
  const model = String((settings.data as { model: string }).model)
  const expected = model === "cpa" ? "registration" : model === "cpi" ? "install" : "sale"
  if (input.kind !== expected) throw new ProductError(`This campaign records ${expected} conversions.`)
  const commissionValue = Number((settings.data as { commission_value: number }).commission_value)
  const commission =
    model === "cps" && input.revenue != null ? Number(((input.revenue * commissionValue) / 100).toFixed(2)) : commissionValue
  const inserted = await supabase.from("affiliate_conversions").insert({
    link_id: (link.data as { id: string }).id,
    kind: input.kind,
    revenue: input.revenue,
    commission,
    idempotency_key: input.idempotencyKey,
  })
  if (inserted.error) {
    if (/unique|duplicate/i.test(inserted.error.message)) {
      await remember(supabase, `aff-conv-${input.idempotencyKey}`, { recorded: false, reason: "duplicate" })
      return { recorded: false, reason: "duplicate" }
    }
    throw new ProductError("Could not record the conversion.")
  }
  const conversion = await supabase
    .from("affiliate_conversions")
    .select("id")
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle()
  const sourceId = String((conversion.data as { id?: string } | null)?.id ?? input.idempotencyKey)
  await supabase.from("payouts").insert({
    creator_id: (link.data as { creator_id: string }).creator_id,
    source_type: "affiliate",
    source_id: sourceId,
    amount: commission,
    currency: String((settings.data as { currency?: string }).currency ?? "INR"),
    status: "owed",
  })
  const creator = await supabase.from("creators").select("account_user_id").eq("id", (link.data as { creator_id: string }).creator_id).maybeSingle()
  const accountId = (creator.data as { account_user_id?: string } | null)?.account_user_id
  if (accountId) {
    await notify(supabase, {
      userId: accountId,
      title: "Affiliate conversion",
      body: `A ${input.kind} was recorded on your tracking link.`,
      href: "/creator/affiliate",
      dedupeKey: `aff-conv-${input.idempotencyKey}`,
    })
  }
  await track(supabase, {
    name: "affiliate_conversion",
    entityType: "affiliate_link",
    entityId: (link.data as { id: string }).id,
    metadata: { kind: input.kind, commission },
  })
  const result = { recorded: true, commission }
  await remember(supabase, `aff-conv-${input.idempotencyKey}`, result)
  return result
}

export async function affiliateBrandStats(userId: string) {
  const supabase = await productDb()
  const campaigns = await supabase.from("campaigns").select("id, name, lifecycle").eq("user_id", userId).eq("product_type", "affiliate")
  const ids = (campaigns.data ?? []).map((row) => String((row as { id: string }).id))
  if (!ids.length) {
    return { campaigns: [], totals: { clicks: 0, conversions: 0, revenue: 0, payout: 0 }, creators: [] }
  }
  const links = await supabase.from("affiliate_links").select("*").in("campaign_id", ids)
  const linkIds = (links.data ?? []).map((row) => String((row as { id: string }).id))
  const [clicks, conversions] = await Promise.all([
    linkIds.length ? supabase.from("affiliate_clicks").select("id, link_id").in("link_id", linkIds) : { data: [] },
    linkIds.length ? supabase.from("affiliate_conversions").select("*").in("link_id", linkIds) : { data: [] },
  ])
  const revenue = (conversions.data ?? []).reduce((sum, row) => sum + Number((row as { revenue?: number }).revenue ?? 0), 0)
  const payout = (conversions.data ?? []).reduce((sum, row) => sum + Number((row as { commission?: number }).commission ?? 0), 0)
  const creatorIds = [...new Set((links.data ?? []).map((row) => String((row as { creator_id: string }).creator_id)))]
  const names = creatorIds.length
    ? await supabase.from("creators").select("id, name, handle").in("id", creatorIds)
    : { data: [] }
  const nameMap = new Map((names.data ?? []).map((row) => [String((row as { id: string }).id), row as Record<string, unknown>]))
  const creators = creatorIds.map((id) => {
    const ownLinks = (links.data ?? []).filter((row) => String((row as { creator_id: string }).creator_id) === id)
    const ownLinkIds = ownLinks.map((row) => String((row as { id: string }).id))
    const ownClicks = (clicks.data ?? []).filter((row) => ownLinkIds.includes(String((row as { link_id: string }).link_id)))
    const ownConv = (conversions.data ?? []).filter((row) => ownLinkIds.includes(String((row as { link_id: string }).link_id)))
    return {
      id,
      name: String(nameMap.get(id)?.name ?? "Creator"),
      handle: String(nameMap.get(id)?.handle ?? ""),
      clicks: ownClicks.length,
      conversions: ownConv.length,
      revenue: ownConv.reduce((sum, row) => sum + Number((row as { revenue?: number }).revenue ?? 0), 0),
      payout: ownConv.reduce((sum, row) => sum + Number((row as { commission?: number }).commission ?? 0), 0),
    }
  })
  return {
    campaigns: (campaigns.data ?? []) as Record<string, unknown>[],
    totals: { clicks: (clicks.data ?? []).length, conversions: (conversions.data ?? []).length, revenue, payout },
    creators,
    links: (links.data ?? []) as Record<string, unknown>[],
  }
}

export async function affiliateCreatorStats(userId: string) {
  const supabase = await productDb()
  const creator = await supabase.from("creators").select("id").eq("account_user_id", userId).maybeSingle()
  if (!creator.data) return { links: [], clicks: 0, conversions: 0, earnings: 0, rate: null as number | null }
  const creatorId = String((creator.data as { id: string }).id)
  const links = await supabase.from("affiliate_links").select("*").eq("creator_id", creatorId)
  const linkIds = (links.data ?? []).map((row) => String((row as { id: string }).id))
  const [clicks, conversions] = await Promise.all([
    linkIds.length ? supabase.from("affiliate_clicks").select("id, link_id").in("link_id", linkIds) : { data: [] },
    linkIds.length ? supabase.from("affiliate_conversions").select("*").in("link_id", linkIds) : { data: [] },
  ])
  const earnings = (conversions.data ?? []).reduce((sum, row) => sum + Number((row as { commission?: number }).commission ?? 0), 0)
  const clickCount = (clicks.data ?? []).length
  const convCount = (conversions.data ?? []).length
  return {
    links: (links.data ?? []) as Record<string, unknown>[],
    clicks: clickCount,
    conversions: convCount,
    earnings,
    rate: clickCount ? convCount / clickCount : null,
  }
}
