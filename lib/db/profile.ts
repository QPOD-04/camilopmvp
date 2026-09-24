import type { SupabaseClient, User } from "@supabase/supabase-js"
import { FREE_MONTHLY_CREDITS } from "@/lib/domain/constants"
import { initialCycle } from "@/lib/credits/logic"

export async function ensureProfile(supabase: SupabaseClient, authUser: User) {
  const existing = await supabase.from("users").select("*").eq("id", authUser.id).maybeSingle()
  if (existing.error) throw new Error(existing.error.message)
  if (existing.data) return existing.data

  const metadata = authUser.user_metadata ?? {}
  const name = String(metadata.name || authUser.email?.split("@")[0] || "Camilot user")
  const companyName = String(metadata.company_name || metadata.companyName || "")
  const created = await supabase
    .from("users")
    .insert({
      id: authUser.id,
      name,
      email: authUser.email,
      company_name: companyName,
      role: "brand",
      onboarding_complete: false,
    })
    .select("*")
    .single()
  if (created.error) throw new Error(created.error.message)

  const cycle = initialCycle(new Date(), FREE_MONTHLY_CREDITS)
  const account = await supabase
    .from("credit_accounts")
    .insert({
      id: crypto.randomUUID(),
      user_id: authUser.id,
      plan_id: "free",
      balance: cycle.balance,
      allowance: cycle.allowance,
      used_this_cycle: cycle.usedThisCycle,
      cycle_start: cycle.cycleStart,
      cycle_end: cycle.cycleEnd,
    })
    .select("id")
    .single()
  if (account.error) throw new Error(account.error.message)
  const transaction = await supabase.from("credit_transactions").insert({
    id: crypto.randomUUID(),
    user_id: authUser.id,
    account_id: account.data.id,
    amount: FREE_MONTHLY_CREDITS,
    balance_after: FREE_MONTHLY_CREDITS,
    reason: "signup_grant",
    note: "Opening allowance of 100 credits.",
  })
  if (transaction.error) throw new Error(transaction.error.message)
  return created.data
}
