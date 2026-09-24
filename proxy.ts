import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export async function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-pathname", request.nextUrl.pathname)

  const continueWith = () => {
    const headers = new Headers(request.headers)
    headers.set("x-pathname", request.nextUrl.pathname)
    const code = request.nextUrl.searchParams.get("c")
    if (code) headers.set("x-cadence-code", code)
    const response = NextResponse.next({ request: { headers } })
    response.headers.set("Cache-Control", "private, no-store")
    response.headers.set("Vary", "Cookie")
    return response
  }

  return continueWith()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|templates|.*\\.svg).*)"],
}
