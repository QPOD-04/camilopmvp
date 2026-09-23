import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

const PROTECTED = [/^\/dashboard/, /^\/onboarding/, /^\/campaigns/, /^\/creators/, /^\/credits/, /^\/settings/, /^\/admin/]

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const loggedIn = Boolean(request.cookies.get("cadence_session")?.value)
  if (PROTECTED.some((pattern) => pattern.test(pathname)) && !loggedIn) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    url.searchParams.set("next", pathname)
    return NextResponse.redirect(url)
  }
  if (loggedIn && (pathname === "/login" || pathname === "/signup")) {
    const url = request.nextUrl.clone()
    url.pathname = "/dashboard"
    url.search = ""
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|templates|.*\\.svg).*)"],
}
