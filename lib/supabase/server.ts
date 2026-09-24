import { createServerClient } from "@supabase/ssr"
import { cookies, headers } from "next/headers"
import { requestIsSecure, supabaseCookieOptions } from "@/lib/supabase/cookies"
import { supabasePublicEnv } from "@/lib/supabase/env"

export async function createSupabaseServer() {
  const env = supabasePublicEnv()
  if (!env) return null
  const headerStore = await headers()
  const cookieStore = await cookies()
  const embedded = cookieStore.get("cadence_embed")?.value === "1"
  return createServerClient(env.url, env.key, {
    cookieOptions: supabaseCookieOptions(requestIsSecure(headerStore), embedded),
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
