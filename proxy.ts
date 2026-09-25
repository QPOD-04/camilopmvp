import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { supabasePublicEnv } from "@/lib/supabase/env"

const PROTECTED = [
  "/dashboard",
  "/campaigns",
  "/creators",
  "/credits",
  "/settings",
  "/onboarding",
  "/admin",
  "/brand",
  "/creator",
]

function isProtected(pathname: string) {
  return PROTECTED.some((path) => pathname === path || pathname.startsWith(`${path}/`))
}

export async function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-pathname", request.nextUrl.pathname)
  requestHeaders.delete("x-cadence-user")
  let supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } })
  const env = supabasePublicEnv()
  if (!env) return supabaseResponse

  let pendingCookies: { name: string; value: string; options?: Parameters<typeof supabaseResponse.cookies.set>[2] }[] = []
  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        pendingCookies = cookiesToSet
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } })
        cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options))
      },
    },
  })

  const { data } = await supabase.auth.getUser()
  if (data.user) requestHeaders.set("x-cadence-user", data.user.id)
  supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } })
  pendingCookies.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options))
  if (!data.user && isProtected(request.nextUrl.pathname)) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = "/login"
    redirectUrl.searchParams.set("next", request.nextUrl.pathname)
    const redirect = NextResponse.redirect(redirectUrl)
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirect.cookies.set(cookie.name, cookie.value)
    })
    return redirect
  }

  return supabaseResponse
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|templates|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)).*)"],
}
