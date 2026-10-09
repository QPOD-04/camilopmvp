import "server-only"

import { createClient } from "@supabase/supabase-js"

import { supabaseUrl } from "@/lib/supabase/env"

export function createSupabaseAdmin() {
  const url = supabaseUrl()
  // SUPABASE_SECRET_KEY is the name the Vercel Supabase integration uses.
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)?.trim()
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
