import { AuthFrame } from "@/components/camilot/auth-frame"
import { ForgotForm } from "@/components/camilot/auth-forms"

export const metadata = { title: "Reset password" }

export default function ForgotPasswordPage() {
  return (
    <AuthFrame
      eyebrow="Account recovery"
      title="Reset your password"
      description="We will send a link if that email has an account."
    >
      <ForgotForm />
    </AuthFrame>
  )
}
