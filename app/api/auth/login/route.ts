import { redirectWithSession, safeNextPath } from "@/lib/auth"
import { assertFormOrigin, formErrorPath } from "@/lib/auth/form-post"
import { authenticate } from "@/lib/db/mutations"
import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const formData = await request.formData()
  const next = safeNextPath(String(formData.get("next") ?? ""))
  try {
    assertFormOrigin(request)
    const result = await authenticate(String(formData.get("email") ?? ""), String(formData.get("password") ?? ""))
    const destination = next || (result.user.onboardingComplete ? "/dashboard" : "/onboarding")
    return redirectWithSession(request, destination, result.token)
  } catch (error) {
    const extra = next ? { next } : undefined
    return new NextResponse(null, { status: 303, headers: { Location: formErrorPath("/login", error, extra) } })
  }
}
