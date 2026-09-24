import { Logo } from "@/components/cadence/logo"
import { SupabaseResetForm } from "@/components/cadence/auth-forms"

export const metadata = { title: "Choose a new password" }

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center px-5 py-16">
      <Logo />
      <h1 className="mt-8 text-4xl">Choose a new password</h1>
      <div className="mt-6"><SupabaseResetForm /></div>
    </main>
  )
}
