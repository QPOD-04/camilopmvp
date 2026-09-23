import type { CookieOptions } from "@supabase/ssr"

type HeaderSource = { get(name: string): string | null }

export function requestIsSecure(headerStore: HeaderSource) {
  const proto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim()
  const origin = headerStore.get("origin") ?? ""
  const referer = headerStore.get("referer") ?? ""
  return proto === "https" || origin.startsWith("https://") || referer.startsWith("https://")
}

export function supabaseCookieOptions(secure: boolean): CookieOptions {
  if (!secure) return { path: "/", sameSite: "lax", secure: false }
  return { path: "/", sameSite: "none", secure: true, partitioned: true }
}
