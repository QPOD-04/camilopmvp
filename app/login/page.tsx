import { redirect } from "next/navigation"
import { getCurrentUser, safeNextPath } from "@/lib/auth"
import { AuthFrame } from "@/components/camilot/auth-frame"
import { SignInForm } from "@/components/camilot/auth-forms"

export const metadata = { title: "Log in" }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string; error?: string }>
}) {
  const query = await searchParams
  const user = await getCurrentUser()
  if (user) redirect(safeNextPath(query.next) || (user.onboardingComplete ? "/dashboard" : "/onboarding"))
  return (
    <AuthFrame
      eyebrow="Welcome back"
      title="Log in to Camilot"
      description="Pick up a campaign, a strategy, or a shortlist."
    >
      <SignInForm next={query.next} reset={query.reset === "1"} error={query.error?.slice(0, 180)} />
    </AuthFrame>
  )
}
