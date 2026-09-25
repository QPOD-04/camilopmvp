import { createSupabaseServer } from "@/lib/supabase/server"
import { Notice } from "@/components/camilot/bits"

export async function EmailVerificationNotice() {
  const supabase = await createSupabaseServer()
  if (!supabase) return null
  const { data } = await supabase.auth.getUser()
  const confirmed = data.user?.email_confirmed_at
  if (confirmed) return null
  return (
    <Notice tone="warning" title="Email not verified">
      Check your inbox for the Supabase confirmation email. Some campaign notifications go to this address. Configure{" "}
      <code>RESEND_API_KEY</code> if you want Camilot to send product email as well.
    </Notice>
  )
}
