import { redirect } from "next/navigation"
import { getCurrentUser } from "@/lib/auth"
import { CREDITS_PER_CREATOR, FREE_MONTHLY_CREDITS } from "@/lib/domain/constants"
import { AuthFrame } from "@/components/camilot/auth-frame"
import { SignUpForm } from "@/components/camilot/auth-forms"

export const metadata = { title: "Create account" }

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const query = await searchParams
  const user = await getCurrentUser()
  if (user) redirect(user.onboardingComplete ? "/dashboard" : "/onboarding")
  return (
    <AuthFrame
      eyebrow="Get started"
      title="Create your Camilot account"
      description={`You get ${FREE_MONTHLY_CREDITS} credits, enough to activate ${Math.floor(FREE_MONTHLY_CREDITS / CREDITS_PER_CREATOR)} creators. They reset every 30 days.`}
    >
      <SignUpForm error={query.error?.slice(0, 180)} />
    </AuthFrame>
  )
}
