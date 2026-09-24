import { redirect } from "next/navigation"
import { getCurrentUser } from "@/lib/auth"
import { Logo } from "@/components/camilot/logo"
import { SignUpForm } from "@/components/camilot/auth-forms"

export const metadata = { title: "Create account" }

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const query = await searchParams
  const user = await getCurrentUser()
  if (user) redirect(user.onboardingComplete ? "/dashboard" : "/onboarding")
  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center px-5 py-16">
      <Logo />
      <h1 className="mt-8 text-4xl">Create an account</h1>
      <p className="mt-2 text-sm text-muted-foreground">You get 100 credits, enough to activate 10 creators. They reset every 30 days.</p>
      <div className="mt-6">
        <SignUpForm error={query.error?.slice(0, 180)} />
      </div>
    </main>
  )
}
