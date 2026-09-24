import { Logo } from "@/components/camilot/logo"
import { ForgotForm } from "@/components/camilot/auth-forms"

export const metadata = { title: "Reset password" }

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center px-5 py-16">
      <Logo />
      <h1 className="mt-8 text-4xl">Reset password</h1>
      <p className="mt-2 text-sm text-muted-foreground">We will send a link if that email has an account.</p>
      <div className="mt-6"><ForgotForm /></div>
    </main>
  )
}
