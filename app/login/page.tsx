import { redirect } from "next/navigation"
import { getCurrentUser, safeNextPath } from "@/lib/auth"
import { Logo } from "@/components/cadence/logo"
import { SignInForm } from "@/components/cadence/auth-forms"

export const metadata = { title: "Log in" }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; error?: string }> }) {
  const query = await searchParams
  const user = await getCurrentUser()
  if (user) redirect(safeNextPath(query.next) || (user.onboardingComplete ? "/dashboard" : "/onboarding"))
  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center px-5 py-16">
      <Logo />
      <h1 className="mt-8 text-4xl">Log in</h1>
      <p className="mt-2 text-sm text-muted-foreground">Pick up a campaign, a strategy, or a shortlist.</p>
      <div className="mt-6">
        <SignInForm next={query.next} reset={query.reset === "1"} error={query.error?.slice(0, 180)} />
      </div>
    </main>
  )
}
