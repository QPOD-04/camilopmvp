"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useActionState, useEffect, useState } from "react"
import { forgotPasswordAction, resetPasswordAction } from "@/lib/actions/auth"
import { createSupabaseBrowser, openSignedIn, stampSessionCookie } from "@/lib/supabase/browser"
import { Notice } from "@/components/cadence/bits"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

export function GoogleAuthButton({ next }: { next?: string }) {
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  return (
    <div className="grid gap-3">
      <Button
        type="button"
        variant="outline"
        className="h-10"
        disabled={pending}
        onClick={() => {
          const supabase = createSupabaseBrowser()
          if (!supabase) {
            setError("Supabase is not configured.")
            return
          }
          setPending(true)
          setError("")
          const redirectTo = `${window.location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`
          void supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } }).then(({ error: oauthError }) => {
            if (oauthError) {
              setPending(false)
              setError(oauthError.message)
            }
          })
        }}
      >
        {pending ? "Redirecting to Google…" : "Continue with Google"}
      </Button>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <p className="text-center text-xs text-muted-foreground">or use email</p>
    </div>
  )
}

export function SignInForm({ next, reset, error }: { next?: string; reset?: boolean; error?: string }) {
  const [formError, setFormError] = useState(error ?? "")
  const [pending, setPending] = useState(false)
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const email = String(form.get("email") ?? "").trim()
        const password = String(form.get("password") ?? "")
        const supabase = createSupabaseBrowser()
        if (!supabase) {
          setFormError("Supabase is not configured.")
          return
        }
        setPending(true)
        setFormError("")
        void supabase.auth.signInWithPassword({ email, password }).then(async ({ data, error: signInError }) => {
          if (signInError || !data.user) {
            setPending(false)
            setFormError(signInError?.message === "Invalid login credentials" ? "Email or password is incorrect." : signInError?.message || "Email or password is incorrect.")
            return
          }
          if (data.session?.access_token) {
            stampSessionCookie(data.session.access_token)
            await openSignedIn(next || "/dashboard", data.session.access_token)
            return
          }
          window.location.assign(next || "/dashboard")
        })
      }}
    >
      {reset ? <Notice tone="success">Password updated. Log in with the new one.</Notice> : null}
      <GoogleAuthButton next={next} />
      <label className="grid gap-2"><Label>Email</Label><input name="email" type="email" required className="field" autoComplete="email" /></label>
      <label className="grid gap-2"><Label>Password</Label><input name="password" type="password" required className="field" autoComplete="current-password" /></label>
      {formError ? <Notice tone="error">{formError}</Notice> : null}
      <Button type="submit" disabled={pending} className="h-10">{pending ? "Logging in…" : "Log in"}</Button>
      <p className="text-sm text-muted-foreground">No account? <Link className="underline" href="/signup">Create one</Link> · <Link className="underline" href="/forgot-password">Reset password</Link></p>
      <p className="rounded-xl bg-muted px-3 py-2 text-xs leading-5 text-muted-foreground">Demo admin: admin@cadence.test · Cadence-Admin-2026</p>
    </form>
  )
}

export function SignUpForm({ error }: { error?: string }) {
  const [formError, setFormError] = useState(error ?? "")
  const [pending, setPending] = useState(false)
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const name = String(form.get("name") ?? "").trim()
        const email = String(form.get("email") ?? "").trim()
        const company = String(form.get("company") ?? "").trim()
        const password = String(form.get("password") ?? "")
        const supabase = createSupabaseBrowser()
        if (!supabase) {
          setFormError("Supabase is not configured.")
          return
        }
        setPending(true)
        setFormError("")
        void supabase.auth.signUp({ email, password, options: { data: { name, company_name: company } } }).then(async ({ data, error: signUpError }) => {
          if (signUpError) {
            setPending(false)
            setFormError(/already registered|already exists/i.test(signUpError.message) ? "An account with that email already exists." : signUpError.message)
            return
          }
          if (!data.session) {
            window.location.assign("/login?error=" + encodeURIComponent("Confirm your email, then log in. The Supabase account is created."))
            return
          }
          stampSessionCookie(data.session.access_token)
          await openSignedIn("/dashboard", data.session.access_token)
        })
      }}
    >
      <GoogleAuthButton />
      <label className="grid gap-2"><Label>Your name</Label><input name="name" required className="field" /></label>
      <label className="grid gap-2"><Label>Work email</Label><input name="email" type="email" required className="field" /></label>
      <label className="grid gap-2"><Label>Company</Label><input name="company" required className="field" /></label>
      <label className="grid gap-2"><Label>Password</Label><input name="password" type="password" required minLength={8} className="field" /></label>
      {formError ? <Notice tone="error">{formError}</Notice> : null}
      <Button type="submit" disabled={pending} className="h-10">{pending ? "Creating account…" : "Create account"}</Button>
      <p className="text-sm text-muted-foreground">Already have an account? <Link className="underline" href="/login">Log in</Link></p>
    </form>
  )
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, null)
  const resetPath = state && state.ok && "resetPath" in state ? state.resetPath : undefined
  return (
    <form action={action} className="grid gap-4">
      <label className="grid gap-2"><Label>Email</Label><input name="email" type="email" required className="field" /></label>
      {state && !state.ok ? <Notice tone="error">{state.error}</Notice> : null}
      {state && state.ok ? (
        <Notice tone="success" title="Reset link">
          {state.message}{" "}
          {resetPath ? <Link className="underline" href={resetPath}>Open reset page</Link> : null}
        </Notice>
      ) : null}
      <Button type="submit" disabled={pending} className="h-10">{pending ? "Looking up…" : "Send reset link"}</Button>
    </form>
  )
}

export function SupabaseResetForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const supabase = createSupabaseBrowser()
    if (!supabase) return
    const code = new URL(window.location.href).searchParams.get("code")
    void (async () => {
      if (code) {
        const exchanged = await supabase.auth.exchangeCodeForSession(code)
        if (exchanged.error) {
          setError(exchanged.error.message)
          return
        }
      }
      const { data } = await supabase.auth.getSession()
      if (!data.session) setError("Open the reset link from your email, then choose a new password.")
      else setReady(true)
    })()
  }, [])

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        const password = String(new FormData(event.currentTarget).get("password") ?? "")
        const supabase = createSupabaseBrowser()
        if (!supabase) return
        setPending(true)
        void supabase.auth.updateUser({ password }).then(({ error: updateError }) => {
          setPending(false)
          if (updateError) setError(updateError.message)
          else router.push("/login?reset=1")
        })
      }}
    >
      <label className="grid gap-2"><Label>New password</Label><input name="password" type="password" required minLength={8} className="field" disabled={!ready || pending} /></label>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button type="submit" disabled={!ready || pending} className="h-10">{pending ? "Saving…" : "Update password"}</Button>
    </form>
  )
}

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, null)
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="token" value={token} />
      <label className="grid gap-2"><Label>New password</Label><input name="password" type="password" required minLength={8} className="field" /></label>
      {state && !state.ok ? <Notice tone="error">{state.error}</Notice> : null}
      <Button type="submit" disabled={pending} className="h-10">{pending ? "Saving…" : "Update password"}</Button>
    </form>
  )
}
