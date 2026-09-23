import { Logo } from "@/components/cadence/logo"
import { ForgotForm } from "@/components/cadence/auth-forms"

export const metadata = { title: "Reset password" }

export default function ForgotPage() {
  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center px-5 py-16">
      <Logo />
      <h1 className="mt-8 text-4xl">Reset password</h1>
      <div className="mt-6"><ForgotForm /></div>
    </main>
  )
}
