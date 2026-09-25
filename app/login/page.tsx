import { redirect } from "next/navigation"
import { destinationFor, getCurrentUser, safeNextPath } from "@/lib/auth"
import { AuthFrame } from "@/components/camilot/auth-frame"
import { SignInForm } from "@/components/camilot/auth-forms"

export const metadata = { title: "Log in" }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string; error?: string; type?: string }>
}) {
  const query = await searchParams
  const type = query.type === "brand" || query.type === "creator" ? query.type : undefined
  const user = await getCurrentUser()
  if (user) redirect(destinationFor(user, safeNextPath(query.next)))
  return (
    <AuthFrame
      eyebrow="Welcome back"
      title="Log in to Camilot"
      description={
        type === "creator"
          ? "Continue to your creator workspace."
          : type === "brand"
            ? "Continue to your brand workspace."
            : "Your role is already stored. We will send you to the right workspace."
      }
    >
      <SignInForm next={query.next} reset={query.reset === "1"} error={query.error?.slice(0, 180)} type={type} />
    </AuthFrame>
  )
}
