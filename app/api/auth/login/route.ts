import { redirectWithSession, safeNextPath } from "@/lib/auth"
import { assertFormOrigin, formErrorPath } from "@/lib/auth/form-post"
import { supabaseAuthErrorResponse, supabaseSignIn } from "@/lib/auth/supabase-flow"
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
    const destination = next || (result.user.onboardingComplete ? "/dashboard" : "/onboarding")
    return redirectWithSession(request, destination, result.token)
  } catch (error) {
    const extra = next ? { next } : undefined
    if (await supabaseReady().catch(() => false)) return supabaseAuthErrorResponse("/login", error, extra)
    return new NextResponse(null, { status: 303, headers: { Location: formErrorPath("/login", error, extra) } })
  }
}
