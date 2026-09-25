import { redirectWithSession, sessionCookieOptions } from "@/lib/auth"
import { assertFormOrigin, formErrorPath } from "@/lib/auth/form-post"
import { supabaseAuthErrorResponse, supabaseSignUp, wantsAuthJson } from "@/lib/auth/supabase-flow"
import { supabaseReady } from "@/lib/db/provider"
import { createAccount } from "@/lib/db/mutations"
import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const formData = await request.formData()
  const ready = await supabaseReady()
  try {
    assertFormOrigin(request)
    if (ready) return supabaseSignUp(request, formData)
    const role = String(formData.get("type") ?? formData.get("role") ?? "") === "creator" ? "creator" : "brand"
    const result = await createAccount({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      companyName: String(formData.get("company") ?? ""),
      role,
    })
    const destination = role === "creator" ? "/creator/onboarding" : "/brand/onboarding"
    if (wantsAuthJson(request)) {
      const response = NextResponse.json({ ok: true, redirect: destination }, { headers: { "cache-control": "no-store" } })
      response.cookies.set("cadence_session", result.token, sessionCookieOptions(request.headers))
      return response
    }
    return redirectWithSession(request, destination, result.token)
  } catch (error) {
    if (ready) return supabaseAuthErrorResponse(request, "/signup", error)
    if (wantsAuthJson(request)) {
      const message = error instanceof Error ? error.message : "Something went wrong. Try again."
      return NextResponse.json({ ok: false, error: message.slice(0, 180) }, { status: 400 })
    }
    return new NextResponse(null, { status: 303, headers: { Location: formErrorPath("/signup", error) } })
  }
}
