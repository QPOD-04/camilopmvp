import { Logo } from "@/components/cadence/logo"
import { ResetForm, SupabaseResetForm } from "@/components/cadence/auth-forms"
import { supabaseReady } from "@/lib/db/provider"

export const metadata = { title: "Choose a password" }

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const query = await searchParams
  const ready = await supabaseReady()
  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center px-5 py-16">
      <Logo />
      <h1 className="mt-8 text-4xl">Choose a new password</h1>
      <div className="mt-6">
        {ready ? <SupabaseResetForm /> : query.token ? <ResetForm token={query.token} /> : <p className="text-sm">This reset link is missing a token.</p>}
      </div>
    </main>
  )
}
