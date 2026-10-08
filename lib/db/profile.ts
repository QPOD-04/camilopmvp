import type { SupabaseClient, User } from "@supabase/supabase-js"
import { parseSignupRole } from "@/lib/auth/roles"

export async function ensureProfile(supabase: SupabaseClient, authUser: User, preferredRole?: "brand" | "creator") {
  const existing = await supabase.from("users").select("*").eq("id", authUser.id).maybeSingle()
  if (existing.error) throw new Error(existing.error.message)
  if (existing.data) return existing.data

  const metadata = authUser.user_metadata ?? {}
  const name = String(metadata.name || authUser.email?.split("@")[0] || "Camilot user")
  const companyName = String(metadata.company_name || metadata.companyName || "")
  const role = parseSignupRole(preferredRole ?? metadata.role)
  const created = await supabase
    .from("users")
    .insert({
      id: authUser.id,
      name,
      email: authUser.email,
      company_name: companyName,
      role,
      onboarding_complete: false,
      onboarding_status: "not_started",
      onboarding_step: 1,
    })
    .select("*")
    .single()
  if (created.error) throw new Error(created.error.message)

  if (role === "creator") return created.data

  const account = await supabase.rpc("ensure_my_credit_account")
  if (account.error) throw new Error(account.error.message)
  return created.data
}

export async function applySignupRole(supabase: SupabaseClient, userId: string, role: "brand" | "creator") {
  const existing = await supabase
    .from("users")
    .select("id, role, onboarding_status")
    .eq("id", userId)
    .maybeSingle()
  if (existing.error || !existing.data) return existing.data ?? null
  if (existing.data.role === role) return existing.data
  if (existing.data.role !== "brand" || existing.data.onboarding_status !== "not_started" || role !== "creator") {
    return existing.data
  }
  const updated = await supabase.from("users").update({ role: "creator" }).eq("id", userId).select("*").maybeSingle()
  if (updated.error) return existing.data
  return updated.data ?? existing.data
}
