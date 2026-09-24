import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { NextResponse } from "next/server"
import { userFromToken, toPublicUser } from "@/lib/db/mutations"
import { ensureProfile } from "@/lib/db/profile"
import { supabaseReady } from "@/lib/db/provider"
import type { User } from "@/lib/domain/types"
import { readHandoff } from "@/lib/auth/handoff"
import { createSupabaseServer } from "@/lib/supabase/server"

const COOKIE = "cadence_session"

export function safeNextPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return ""
  return value
}

type HeaderSource = { get(name: string): string | null }

// The preview serves this app inside a cross-site HTTPS iframe. Chrome drops a
// SameSite=Lax cookie set there, so the following navigation has no session.
// Partitioned Secure cookies are kept for that frame. Direct HTTP stays Lax.
export function sessionCookieOptions(headerStore: HeaderSource) {
  const proto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim()
  const origin = headerStore.get("origin") ?? ""
  const referer = headerStore.get("referer") ?? ""
  const secure = proto === "https" || origin.startsWith("https://") || referer.startsWith("https://")
  if (!secure) {
    return { httpOnly: true, sameSite: "lax" as const, secure: false, path: "/", maxAge: 60 * 60 * 24 * 14 }
  }
  return {
    httpOnly: true,
    sameSite: "none" as const,
    secure: true,
    partitioned: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  }
}

export function redirectWithSession(request: Request, path: string, token: string) {
  const response = new NextResponse(null, { status: 303, headers: { Location: path } })
  response.cookies.set(COOKIE, token, sessionCookieOptions(request.headers))
  return response
}

export function redirectClearingSession(request: Request, path: string) {
  const response = new NextResponse(null, { status: 303, headers: { Location: path } })
  response.cookies.set(COOKIE, "", { ...sessionCookieOptions(request.headers), maxAge: 0 })
  return response
}

function profileUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    email: String(row.email ?? ""),
    passwordHash: "",
    companyName: String(row.company_name ?? ""),
    role: row.role === "admin" ? "admin" : "brand",
    createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
    onboardingComplete: Boolean(row.onboarding_complete),
  }
}

export async function getCurrentUser() {
  if (await supabaseReady()) {
    const supabase = await createSupabaseServer()
    if (!supabase) return null
    const headerStore = await headers()
    const access = readHandoff(headerStore.get("x-cadence-code")) || (await cookies()).get("cadence_access")?.value
    const { data, error } = access ? await supabase.auth.getUser(access) : await supabase.auth.getUser()
    if (error || !data.user) return null
    const profile = await ensureProfile(supabase, data.user)
    return toPublicUser(profileUser(profile as Record<string, unknown>))
  }
  const jar = await cookies()
  return userFromToken(jar.get(COOKIE)?.value)
}

export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) {
    const path = safeNextPath((await headers()).get("x-pathname"))
    redirect(path && path !== "/login" && path !== "/signup" ? `/restore?next=${encodeURIComponent(path)}` : "/login")
  }
  return user
}

export async function requireAdmin() {
  const user = await requireUser()
  if (user.role !== "admin") return null
  return user
}
