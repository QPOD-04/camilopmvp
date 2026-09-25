import { redirectWithSession, safeNextPath, sessionCookieOptions } from "@/lib/auth"
import { assertFormOrigin, formErrorPath } from "@/lib/auth/form-post"
import { supabaseAuthErrorResponse, supabaseSignIn, wantsAuthJson } from "@/lib/auth/supabase-flow"
import { supabaseReady } from "@/lib/db/provider"
import { authenticate } from "@/lib/db/mutations"
import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const formData = await request.formData()
  const next = safeNextPath(String(formData.get("next") ?? ""))
  try {
    assertFormOrigin(request)
    if (await supabaseReady()) return supabaseSignIn(request, formData)
    const result = await authenticate(String(formData.get("email") ?? ""), String(formData.get("password") ?? ""))
    const destination = next || (result.user.role === "creator"
      ? result.user.onboardingComplete
        ? "/creator/dashboard"
        : "/creator/onboarding"
      : result.user.onboardingComplete
        ? "/brand/dashboard"
        : "/brand/onboarding")
    if (wantsAuthJson(request)) {
      const response = NextResponse.json({ ok: true, redirect: destination }, { headers: { "cache-control": "no-store" } })
      response.cookies.set("cadence_session", result.token, sessionCookieOptions(request.headers))
      return response
    }
    return redirectWithSession(request, destination, result.token)
  } catch (error) {
    const extra = next ? { next } : undefined
    if (await supabaseReady().catch(() => false)) return supabaseAuthErrorResponse(request, "/login", error, extra)
    if (wantsAuthJson(request)) {
      const message = error instanceof Error ? error.message : "Something went wrong. Try again."
      return NextResponse.json({ ok: false, error: message.slice(0, 180) }, { status: 400 })
    }
    return new NextResponse(null, { status: 303, headers: { Location: formErrorPath("/login", error, extra) } })
  }
}
