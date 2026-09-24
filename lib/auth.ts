import { cache } from "react"
import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { NextResponse } from "next/server"
import { userFromToken } from "@/lib/db/mutations"
import { supabaseConfigured } from "@/lib/supabase/env"
import type { User } from "@/lib/domain/types"
import { createSupabaseServer } from "@/lib/supabase/server"

const COOKIE = "cadence_session"

export function safeNextPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return ""
  return value
}

type HeaderSource = { get(name: string): string | null }

export function sessionCookieOptions(headerStore: HeaderSource) {
  const proto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim()
  const secure = proto === "https"
  return { httpOnly: true, sameSite: "lax" as const, secure, path: "/", maxAge: 60 * 60 * 24 * 14 }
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

export type PublicUser = Omit<User, "passwordHash">

function toPublic(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    companyName: user.companyName,
    role: user.role,
    createdAt: user.createdAt,
    onboardingComplete: user.onboardingComplete,
  }
}

export const getCurrentUser = cache(async (): Promise<PublicUser | null> => {
  if (supabaseConfigured()) {
    const userId = (await headers()).get("x-cadence-user")
    if (!userId) return null
    const supabase = await createSupabaseServer()
    if (!supabase) return null
    const profile = await supabase.from("users").select("*").eq("id", userId).maybeSingle()
    if (profile.error || !profile.data) return null
    return toPublic(profileUser(profile.data as Record<string, unknown>))
  }
  const jar = await cookies()
  return userFromToken(jar.get(COOKIE)?.value)
})

export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) {
    const path = safeNextPath((await headers()).get("x-pathname"))
    redirect(path ? `/login?next=${encodeURIComponent(path)}` : "/login")
  }
  return user
}

export async function requireAdmin() {
  const user = await requireUser()
  if (user.role !== "admin") return null
  return user
}
