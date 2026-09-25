import { NextResponse } from "next/server"
import { destinationFor, safeNextPath } from "@/lib/auth"
import { profileFromRow } from "@/lib/auth/profile-row"
import { parseSignupRole } from "@/lib/auth/roles"
import { applySignupRole, ensureProfile } from "@/lib/db/profile"
import { createSupabaseServer } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const next = safeNextPath(url.searchParams.get("next"))
  const role = parseSignupRole(url.searchParams.get("type") ?? url.searchParams.get("role"))
  const supabase = await createSupabaseServer()
  if (!supabase) return NextResponse.json({ ok: false, redirect: "/login" }, { status: 401 })
  const { data } = await supabase.auth.getUser()
  if (!data.user) return NextResponse.json({ ok: false, redirect: "/login" }, { status: 401 })
  const profile = await ensureProfile(supabase, data.user, role)
  await applySignupRole(supabase, data.user.id, role)
  const refreshed = await supabase.from("users").select("*").eq("id", data.user.id).maybeSingle()
  const user = profileFromRow((refreshed.data ?? profile) as Record<string, unknown>)
  return NextResponse.json({ ok: true, redirect: destinationFor(user, next) }, { headers: { "cache-control": "no-store" } })
}
