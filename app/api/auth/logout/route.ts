import { redirectClearingSession } from "@/lib/auth"
import { assertFormOrigin } from "@/lib/auth/form-post"
import { destroySession } from "@/lib/db/mutations"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  try {
    assertFormOrigin(request)
  } catch {
    return new NextResponse(null, { status: 303, headers: { Location: "/" } })
  }
  const token = (await cookies()).get("cadence_session")?.value
  await destroySession(token)
  return redirectClearingSession(request, "/")
}
