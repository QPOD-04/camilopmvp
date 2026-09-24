import type { CookieOptions } from "@supabase/ssr"

type HeaderSource = { get(name: string): string | null }

export function requestIsSecure(headerStore: HeaderSource) {
  const proto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim()
  const origin = headerStore.get("origin") ?? ""
  const referer = headerStore.get("referer") ?? ""
  return proto === "https" || origin.startsWith("https://") || referer.startsWith("https://")
}

export function supabaseCookieOptions(secure: boolean, embedded = false): CookieOptions {
  // A cross-site preview frame only keeps a Partitioned cookie. A normal
  // visit uses Lax. The browser writes the cookie; the server must refresh
  // it with the same attributes or the next navigation drops the session.
  if (embedded) return { path: "/", sameSite: "none", secure: true, partitioned: true }
  return { path: "/", sameSite: "lax", secure }
}
