import "server-only"

import { brandCompleteness, type BrandCompleteness } from "@/lib/brand/completeness"
import { EMPTY_BRAND_DRAFT, parseBrandDraft, type BrandOnboardingDraft } from "@/lib/onboarding/drafts"
import { createSupabaseServer } from "@/lib/supabase/server"
import type { Campaign } from "@/lib/domain/types"
import { mapCampaign } from "@/lib/db/map"

export type BrandRecord = BrandOnboardingDraft & {
  id: string
  websiteUrl: string
}

function fromBrandRow(row: Record<string, unknown>): BrandRecord {
  return {
    id: String(row.id),
    contactName: String(row.contact_name ?? ""),
    contactRole: String(row.contact_role ?? ""),
    phone: String(row.phone ?? ""),
    companyName: String(row.company_name ?? ""),
    website: String(row.website_url ?? ""),
    websiteUrl: String(row.website_url ?? ""),
    industry: String(row.industry ?? ""),
    companySize: String(row.company_size ?? ""),
    country: String(row.country ?? ""),
    city: String(row.city ?? ""),
    description: String(row.manual_description ?? ""),
    primaryObjective: String(row.primary_objective ?? ""),
    productsServices: String(row.products_services ?? ""),
    targetAudience: String(row.target_audience ?? ""),
    campaignTypes: Array.isArray(row.preferred_campaign_types) ? (row.preferred_campaign_types as string[]) : [],
  }
}

export async function brandWorkspace(userId: string) {
  const supabase = await createSupabaseServer()
  if (!supabase) throw new Error("Supabase is not configured.")
  const [userResult, brandResult, campaignResult] = await Promise.all([
    supabase.from("users").select("*").eq("id", userId).maybeSingle(),
    supabase.from("brands").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("campaigns").select("*, campaign_strategies(payload)").eq("user_id", userId).order("updated_at", { ascending: false }),
  ])
  if (userResult.error) throw new Error("Could not load the account.")
  const draft = parseBrandDraft((userResult.data as { onboarding_draft?: unknown } | null)?.onboarding_draft)
  const brand = brandResult.data ? fromBrandRow(brandResult.data as Record<string, unknown>) : null
  const merged: BrandOnboardingDraft = {
    ...EMPTY_BRAND_DRAFT,
    ...draft,
    ...(brand
      ? {
          contactName: brand.contactName || draft.contactName,
          contactRole: brand.contactRole || draft.contactRole,
          phone: brand.phone || draft.phone,
          companyName: brand.companyName || draft.companyName,
          website: brand.website || draft.website,
          industry: brand.industry || draft.industry,
          companySize: brand.companySize || draft.companySize,
          country: brand.country || draft.country,
          city: brand.city || draft.city,
          description: brand.description || draft.description,
          primaryObjective: brand.primaryObjective || draft.primaryObjective,
          productsServices: brand.productsServices || draft.productsServices,
          targetAudience: brand.targetAudience || draft.targetAudience,
          campaignTypes: brand.campaignTypes.length ? brand.campaignTypes : draft.campaignTypes,
        }
      : {}),
  }
  const campaigns: Campaign[] = (campaignResult.data ?? []).map((row) => {
    const record = row as Record<string, unknown> & { campaign_strategies?: { payload?: unknown } | { payload?: unknown }[] }
    const strategyRow = Array.isArray(record.campaign_strategies) ? record.campaign_strategies[0] : record.campaign_strategies
    return mapCampaign(record, (strategyRow?.payload as Campaign["strategy"]) ?? null)
  })
  const completeness: BrandCompleteness = brandCompleteness(merged)
  return { brand, draft: merged, campaigns, completeness }
}

export async function saveBrandOnboarding(
  userId: string,
  draft: BrandOnboardingDraft,
  input: { step: number; complete: boolean }
) {
  const supabase = await createSupabaseServer()
  if (!supabase) throw new Error("Supabase is not configured.")
  const existing = await supabase.from("brands").select("id").eq("user_id", userId).maybeSingle()
  if (existing.error) throw new Error("Could not save the brand profile.")
  const brandId = existing.data ? String(existing.data.id) : crypto.randomUUID()
  const payload = {
    id: brandId,
    user_id: userId,
    website_url: draft.website.trim(),
    company_name: draft.companyName.trim(),
    industry: draft.industry.trim(),
    company_size: draft.companySize.trim(),
    country: draft.country.trim(),
    city: draft.city.trim(),
    contact_name: draft.contactName.trim(),
    contact_role: draft.contactRole.trim(),
    phone: draft.phone.trim(),
    primary_objective: draft.primaryObjective.trim(),
    products_services: draft.productsServices.trim(),
    target_audience: draft.targetAudience.trim(),
    preferred_campaign_types: draft.campaignTypes,
    manual_description: draft.description.trim(),
    updated_at: new Date().toISOString(),
  }
  const saved = existing.data
    ? await supabase.from("brands").update(payload).eq("id", brandId)
    : await supabase.from("brands").insert({ ...payload, created_at: new Date().toISOString() })
  if (saved.error) throw new Error("Could not save the brand profile.")

  const userUpdate = await supabase
    .from("users")
    .update({
      name: draft.contactName.trim() || undefined,
      company_name: draft.companyName.trim(),
      onboarding_draft: draft,
      onboarding_step: input.step,
      onboarding_status: input.complete ? "completed" : "in_progress",
    })
    .eq("id", userId)
  if (userUpdate.error) throw new Error("Could not save onboarding progress.")
  return { brandId }
}
