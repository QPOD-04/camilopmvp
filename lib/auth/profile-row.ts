import type { OnboardingStatus, User, UserRole } from "@/lib/domain/types"
import { parseOnboardingStatus, parseStoredRole } from "@/lib/auth/roles"

function iso(value: unknown) {
  if (!value) return ""
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString()
}

export function profileFromRow(row: Record<string, unknown>): User {
  const role: UserRole = parseStoredRole(row.role)
  const onboardingStatus: OnboardingStatus = parseOnboardingStatus(row.onboarding_status, Boolean(row.onboarding_complete))
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    email: String(row.email ?? ""),
    passwordHash: "",
    companyName: String(row.company_name ?? ""),
    role,
    createdAt: row.created_at ? iso(row.created_at) : new Date().toISOString(),
    onboardingComplete: onboardingStatus === "completed" || Boolean(row.onboarding_complete),
    onboardingStatus,
    onboardingStep: Number(row.onboarding_step) > 0 ? Number(row.onboarding_step) : 1,
    onboardingCompletedAt: row.onboarding_completed_at ? iso(row.onboarding_completed_at) : null,
    creatorLinkStatus:
      row.creator_link_status === "linked" ||
      row.creator_link_status === "created" ||
      row.creator_link_status === "ambiguous" ||
      row.creator_link_status === "pending"
        ? row.creator_link_status
        : null,
  }
}

export function publicUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    companyName: user.companyName,
    role: user.role,
    createdAt: user.createdAt,
    onboardingComplete: user.onboardingComplete,
    onboardingStatus: user.onboardingStatus,
    onboardingStep: user.onboardingStep,
    onboardingCompletedAt: user.onboardingCompletedAt,
    creatorLinkStatus: user.creatorLinkStatus,
  }
}
