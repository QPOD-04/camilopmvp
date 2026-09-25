import type { OnboardingStatus, UserRole } from "@/lib/domain/types"

export type SignupRole = "brand" | "creator"

export function parseStoredRole(value: unknown): UserRole {
  if (value === "admin") return "admin"
  if (value === "creator") return "creator"
  return "brand"
}

/** Client-supplied role. Never admin. */
export function parseSignupRole(value: unknown): SignupRole {
  return value === "creator" ? "creator" : "brand"
}

export function parseOnboardingStatus(value: unknown, completedFlag = false): OnboardingStatus {
  if (value === "completed" || completedFlag) return "completed"
  if (value === "in_progress") return "in_progress"
  return "not_started"
}

export function isOnboardingComplete(user: {
  onboardingComplete?: boolean
  onboardingStatus?: OnboardingStatus
}) {
  return Boolean(user.onboardingComplete) || user.onboardingStatus === "completed"
}

export function homePath(user: {
  role: UserRole
  onboardingComplete?: boolean
  onboardingStatus?: OnboardingStatus
}) {
  if (user.role === "admin") return "/admin"
  const ready = isOnboardingComplete(user)
  if (user.role === "creator") return ready ? "/creator/dashboard" : "/creator/onboarding"
  return ready ? "/brand/dashboard" : "/brand/onboarding"
}

export function loginPath(role?: SignupRole | null) {
  return role ? `/login?type=${role}` : "/login"
}

export function signupPath(role?: SignupRole | null) {
  return role ? `/signup?type=${role}` : "/signup"
}

function pathPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

export function isBrandProductPath(pathname: string) {
  return (
    pathPrefix(pathname, "/brand") ||
    pathPrefix(pathname, "/campaigns") ||
    pathPrefix(pathname, "/credits") ||
    pathname === "/dashboard" ||
    pathname === "/onboarding" ||
    pathname === "/settings" ||
    pathPrefix(pathname, "/creators")
  )
}

export function isCreatorProductPath(pathname: string) {
  return pathPrefix(pathname, "/creator")
}

export function isAdminPath(pathname: string) {
  return pathPrefix(pathname, "/admin")
}

export function destinationFor(
  user: { role: UserRole; onboardingComplete?: boolean; onboardingStatus?: OnboardingStatus },
  requestedNext?: string | null
) {
  const home = homePath(user)
  const next = requestedNext && requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : ""
  if (!next) return home

  const ready = isOnboardingComplete(user)

  if (isAdminPath(next) && user.role !== "admin") return home
  if (user.role === "creator" && (isBrandProductPath(next) || isAdminPath(next))) return home
  if (user.role === "brand" && (isCreatorProductPath(next) || isAdminPath(next))) return home
  if (user.role === "admin" && (isBrandProductPath(next) || isCreatorProductPath(next))) return home

  if (!ready && (next.includes("/dashboard") || pathPrefix(next, "/campaigns") || isAdminPath(next))) {
    return home
  }

  return next
}

export function roleLabel(role: UserRole) {
  if (role === "admin") return "Admin"
  if (role === "creator") return "Creator"
  return "Brand"
}
