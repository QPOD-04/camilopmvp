import { AuthFrame } from "@/components/camilot/auth-frame"
import { SupabaseResetForm } from "@/components/camilot/auth-forms"

export const metadata = { title: "Choose a new password" }

export default function ResetPasswordPage() {
  return (
    <AuthFrame
      eyebrow="Account recovery"
      title="Choose a new password"
      description="At least 8 characters. You will be signed in afterwards."
    >
      <SupabaseResetForm />
    </AuthFrame>
  )
}
