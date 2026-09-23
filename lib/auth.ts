import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { destroySession, userFromToken } from "@/lib/db/mutations"

const COOKIE = "cadence_session"

export function safeNextPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return ""
  return value
}

export async function setSessionCookie(token: string) {
  const headerStore = await headers()
  const forwarded = headerStore.get("x-forwarded-proto")
  const jar = await cookies()
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: forwarded === "https" || process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  })
}

export async function clearSessionCookie() {
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  await destroySession(token)
  jar.delete(COOKIE)
}

export async function getCurrentUser() {
  const jar = await cookies()
  return userFromToken(jar.get(COOKIE)?.value)
}

export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) {
    const path = safeNextPath((await headers()).get("x-pathname"))
    redirect(path && path !== "/login" && path !== "/signup" ? `/login?next=${encodeURIComponent(path)}` : "/login")
  }
  return user
}

export async function requireAdmin() {
  const user = await requireUser()
  if (user.role !== "admin") return null
  return user
}
