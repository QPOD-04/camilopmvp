import { createServerClient } from "@supabase/ssr"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { requestIsSecure, supabaseCookieOptions } from "@/lib/supabase/cookies"
import { supabasePublicEnv } from "@/lib/supabase/env"

export async function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-pathname", request.nextUrl.pathname)

  const continueWith = () => {
    const headers = new Headers(request.headers)
    headers.set("x-pathname", request.nextUrl.pathname)
    const response = NextResponse.next({ request: { headers } })
    response.headers.set("Cache-Control", "private, no-store")
    response.headers.set("Vary", "Cookie")
    return response
  }

  let response = continueWith()
  const env = supabasePublicEnv()
  if (!env) return response

  try {
    const supabase = createServerClient(env.url, env.key, {
      cookieOptions: supabaseCookieOptions(requestIsSecure(request.headers), request.cookies.get("cadence_embed")?.value === "1"),
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = continueWith()
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value))
        },
      },
    })
    await supabase.auth.getUser()
  } catch (error) {
    console.error("[supabase] session refresh failed", error instanceof Error ? error.message : error)
  }

  return response
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|templates|.*\\.svg).*)"],
}
