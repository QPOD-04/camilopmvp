import { createSupabaseServer } from "@/lib/supabase/server"
import { supabasePublicEnv } from "@/lib/supabase/env"

let ready: boolean | null = null

export async function supabaseReady() {
  if (ready === true) return true
  if (!supabasePublicEnv()) return false
  const supabase = await createSupabaseServer()
  if (!supabase) return false
  const { error } = await supabase.from("plans").select("id").limit(1)
  // Anon has no grant on plans. Permission denied means the table exists.
  if (!error || error.code === "42501") {
    ready = true
    return true
  }
  if (error.code === "PGRST205" || /schema cache/i.test(error.message)) return false
  console.error("[supabase] schema check failed", error.message)
  return false
}
