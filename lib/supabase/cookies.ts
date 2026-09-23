import type { CookieOptions } from "@supabase/ssr"

type HeaderSource = { get(name: string): string | null }

export function requestIsSecure(headerStore: HeaderSource) {
  const proto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim()
  const origin = headerStore.get("origin") ?? ""
  const referer = headerStore.get("referer") ?? ""
  return proto === "https" || origin.startsWith("https://") || referer.startsWith("https://")
}

export function supabaseCookieOptions(secure: boolean): CookieOptions {
  void secure
  // The preview embeds this app in a cross-site iframe. Chrome drops a
  // SameSite=Lax cookie there, so the login redirect returns to /login.
  // Partitioned Secure cookies are kept for that frame, including on
  // http://127.0.0.1, which Chrome treats as a secure context.
  return { path: "/", sameSite: "none", secure: true, partitioned: true }
}
