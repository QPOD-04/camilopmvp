"use client"

import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { supabasePublicEnv } from "@/lib/supabase/env"

const STORAGE_KEY = "cadence-auth"

export function stampSessionCookie(accessToken: string) {
  const secure = window.location.protocol === "https:"
  const embedded = window.self !== window.top
  const base = `cadence_access=${accessToken}; Path=/; Max-Age=604800`
  if (embedded) document.cookie = `${base}; Secure; SameSite=None; Partitioned`
  else document.cookie = `${base}; SameSite=Lax${secure ? "; Secure" : ""}`
}

export function clearSessionCookie() {
  document.cookie = "cadence_access=; Path=/; Max-Age=0"
  document.cookie = "cadence_access=; Path=/; Max-Age=0; Secure; SameSite=None; Partitioned"
}

export function createSupabaseBrowser() {
  const env = supabasePublicEnv()
  if (!env || typeof window === "undefined") return null
  return createClient(env.url, env.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: STORAGE_KEY,
      storage: window.localStorage,
    },
  })
}

export async function openSignedIn(path: string, accessToken: string) {
  const response = await fetch("/api/auth/handoff", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ access_token: accessToken }),
  })
  const data = (await response.json()) as { code?: string }
  const dest = new URL(path, window.location.origin)
  if (data.code) dest.searchParams.set("c", data.code)
  window.location.assign(dest.pathname + dest.search)
}

export async function keepSession(supabase: SupabaseClient) {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (token) stampSessionCookie(token)
  return data.session
}
