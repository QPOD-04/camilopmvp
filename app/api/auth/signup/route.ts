import { redirectWithSession } from "@/lib/auth"
import { assertFormOrigin, formErrorPath } from "@/lib/auth/form-post"
import { supabaseAuthErrorResponse, supabaseSignUp } from "@/lib/auth/supabase-flow"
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
    const result = await createAccount({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      companyName: String(formData.get("company") ?? ""),
    })
    return redirectWithSession(request, "/onboarding", result.token)
  } catch (error) {
    if (ready) return supabaseAuthErrorResponse("/signup", error)
    return new NextResponse(null, { status: 303, headers: { Location: formErrorPath("/signup", error) } })
  }
}
