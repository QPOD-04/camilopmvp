"use client"

import { createBrowserClient } from "@supabase/ssr"
import { supabaseCookieOptions } from "@/lib/supabase/cookies"
import { supabasePublicEnv } from "@/lib/supabase/env"

export function createSupabaseBrowser() {
  const env = supabasePublicEnv()
  if (!env) return null
  const secure = window.location.protocol === "https:"
  return createBrowserClient(env.url, env.key, { cookieOptions: supabaseCookieOptions(secure) })
}
