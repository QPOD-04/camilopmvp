"use client"

import { createBrowserClient } from "@supabase/ssr"
import type { SupabaseClient } from "@supabase/supabase-js"
import { supabasePublicEnv } from "@/lib/supabase/env"

let browserClient: SupabaseClient | null = null

export function createSupabaseBrowser() {
  const env = supabasePublicEnv()
  if (!env) return null
  if (!browserClient) browserClient = createBrowserClient(env.url, env.key)
  return browserClient
}
