import Link from "next/link"
import { redirect } from "next/navigation"
import { destinationFor, getCurrentUser } from "@/lib/auth"
import { parseSignupRole } from "@/lib/auth/roles"
import { AuthFrame } from "@/components/camilot/auth-frame"
import { SignUpForm } from "@/components/camilot/auth-forms"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Create account" }

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; type?: string }>
}) {
  const query = await searchParams
  const user = await getCurrentUser()
  if (user) redirect(destinationFor(user))
  const type = query.type === "brand" || query.type === "creator" ? parseSignupRole(query.type) : null

  if (!type) {
    return (
      <AuthFrame
        eyebrow="Get started"
        title="How will you use Camilot?"
        description="Choose once. We store the role on your account, so you will not be asked again."
      >
        <div className="grid grid-cols-1 gap-3">
          <Button nativeButton={false} size="lg" render={<Link href="/signup?type=brand" />}>
            I’m a Brand
          </Button>
          <Button nativeButton={false} variant="outline" size="lg" render={<Link href="/signup?type=creator" />}>
            I’m a Creator
          </Button>
          <p className="pt-2 text-[0.8125rem] text-muted-foreground">
            Already have an account?{" "}
            <Link className="font-medium text-foreground underline" href="/login">
              Log in
            </Link>
          </p>
        </div>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame
      eyebrow={type === "brand" ? "Brand account" : "Creator account"}
      title={type === "brand" ? "Create a brand account" : "Create a creator account"}
      description={
        type === "brand"
          ? "Work email and a password. Company details come in onboarding."
          : "Email and a password. Your creator profile comes next."
      }
    >
      <SignUpForm error={query.error?.slice(0, 180)} type={type} />
    </AuthFrame>
  )
}
