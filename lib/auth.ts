import { cache } from "react"
import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { NextResponse } from "next/server"
import { publicUser, profileFromRow } from "@/lib/auth/profile-row"
import { destinationFor, homePath } from "@/lib/auth/roles"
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

export type PublicUser = Omit<User, "passwordHash">

function toPublic(user: User): PublicUser {
  return publicUser(user)
}

export const getCurrentUser = cache(async (): Promise<PublicUser | null> => {
  if (supabaseConfigured()) {
    const userId = (await headers()).get("x-cadence-user")
    if (!userId) return null
    const supabase = await createSupabaseServer()
    if (!supabase) return null
    const profile = await supabase.from("users").select("*").eq("id", userId).maybeSingle()
    if (profile.error || !profile.data) return null
    return toPublic(profileFromRow(profile.data as Record<string, unknown>))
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

export async function requireBrand() {
  const user = await requireUser()
  if (user.role === "admin") redirect("/admin")
  if (user.role !== "brand") redirect(homePath(user))
  return user
}

export async function requireCreator() {
  const user = await requireUser()
  if (user.role === "admin") redirect("/admin")
  if (user.role !== "creator") redirect(homePath(user))
  return user
}

export async function requireBrandReady() {
  const user = await requireBrand()
  if (!user.onboardingComplete) redirect("/brand/onboarding")
  return user
}

export async function requireCreatorReady() {
  const user = await requireCreator()
  if (!user.onboardingComplete) redirect("/creator/onboarding")
  return user
}

export { destinationFor, homePath }
