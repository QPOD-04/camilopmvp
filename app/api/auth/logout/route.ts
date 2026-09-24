import { redirectClearingSession } from "@/lib/auth"
import { assertFormOrigin } from "@/lib/auth/form-post"
import { supabaseSignOut } from "@/lib/auth/supabase-flow"
import { destroySession } from "@/lib/db/mutations"
import { supabaseReady } from "@/lib/db/provider"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  try {
    assertFormOrigin(request)
  } catch {
    return new NextResponse(null, { status: 303, headers: { Location: "/" } })
  }
  if (await supabaseReady()) return supabaseSignOut(request)
  const token = (await cookies()).get("cadence_session")?.value
  await destroySession(token)
  return redirectClearingSession(request, "/")
}
