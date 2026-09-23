import { redirectWithSession } from "@/lib/auth"
import { assertFormOrigin, formErrorPath } from "@/lib/auth/form-post"
import { createAccount } from "@/lib/db/mutations"
import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const formData = await request.formData()
  try {
    assertFormOrigin(request)
    const result = await createAccount({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      companyName: String(formData.get("company") ?? ""),
    })
    return redirectWithSession(request, "/onboarding", result.token)
  } catch (error) {
    return new NextResponse(null, { status: 303, headers: { Location: formErrorPath("/signup", error) } })
  }
}
