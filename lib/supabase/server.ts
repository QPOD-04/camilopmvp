import { createClient } from "@supabase/supabase-js"
import { createServerClient } from "@supabase/ssr"
import { cookies, headers } from "next/headers"
import { requestIsSecure, supabaseCookieOptions } from "@/lib/supabase/cookies"
import { readHandoff } from "@/lib/auth/handoff"
import { supabasePublicEnv } from "@/lib/supabase/env"

export async function createSupabaseServer() {
  const env = supabasePublicEnv()
  if (!env) return null
  const cookieStore = await cookies()
  const headerStore = await headers()
  const access = readHandoff(headerStore.get("x-cadence-code")) || cookieStore.get("cadence_access")?.value
  if (access) {
    return createClient(env.url, env.key, {
      global: { headers: { Authorization: `Bearer ${access}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  }
  return createServerClient(env.url, env.key, {
    cookieOptions: supabaseCookieOptions(requestIsSecure(headerStore), cookieStore.get("cadence_embed")?.value === "1"),
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // A Server Component cannot write cookies. The proxy refreshes the session.
        }
      },
    },
  })
}
