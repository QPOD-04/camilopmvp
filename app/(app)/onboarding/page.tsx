import { redirect } from "next/navigation"
import { homePath, requireUser } from "@/lib/auth"

export const metadata = { title: "Onboarding" }

export default async function LegacyOnboardingPage() {
  const user = await requireUser()
  if (user.role === "brand") redirect(user.onboardingComplete ? "/brand/dashboard" : "/brand/onboarding")
  redirect(homePath(user))
}
