import type { CookieOptions } from "@supabase/ssr"

type HeaderSource = { get(name: string): string | null }

export function requestIsSecure(headerStore: HeaderSource) {
  const proto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim()
  const origin = headerStore.get("origin") ?? ""
  const referer = headerStore.get("referer") ?? ""
  return proto === "https" || origin.startsWith("https://") || referer.startsWith("https://")
}

export function supabaseCookieOptions(secure: boolean): CookieOptions {
  // The preview is a cross-site HTTPS frame, and Chrome drops a Lax cookie
  // there. A Partitioned Secure cookie is kept for that frame. It has to be
  // set on the login document itself; a cookie set from fetch() is not sent
  // on the following navigation, which is what bounced /onboarding to /login.
  if (secure) return { path: "/", sameSite: "none", secure: true, partitioned: true }
  return { path: "/", sameSite: "lax", secure: false }
}
