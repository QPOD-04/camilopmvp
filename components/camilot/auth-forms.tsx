"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useActionState, useEffect, useState } from "react"
import { forgotPasswordAction, resetPasswordAction } from "@/lib/actions/auth"
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "@/lib/domain/constants"
import { createSupabaseBrowser } from "@/lib/supabase/browser"
import { Field, Notice, Spinner } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" className="size-4" aria-hidden>
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.71-1.57 2.68-3.89 2.68-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.34A9 9 0 0 0 9 18Z"
      />
      <path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 0 1 3.97 7.3V4.96H.96a9 9 0 0 0 0 8.1l3.01-2.34Z" />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96L3.97 7.3C4.68 5.18 6.66 3.58 9 3.58Z"
      />
    </svg>
  )
}

function Divider() {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-border" />
      <span className="text-xs text-subtle">or use email</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}

export function GoogleAuthButton({ next, type }: { next?: string; type?: "brand" | "creator" }) {
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  return (
    <div className="grid grid-cols-1 gap-4">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => {
          const supabase = createSupabaseBrowser()
          if (!supabase) {
            setError("Supabase is not configured.")
            return
          }
          setPending(true)
          setError("")
          if (type) document.cookie = `camilot_role_intent=${type}; path=/; max-age=3600; samesite=lax`
          const params = new URLSearchParams()
          if (next) params.set("next", next)
          if (type) params.set("type", type)
          const redirectTo = `${window.location.origin}/auth/callback${params.size ? `?${params}` : ""}`
          void supabase.auth
            .signInWithOAuth({ provider: "google", options: { redirectTo } })
            .then(({ error: oauthError }) => {
              if (oauthError) {
                setPending(false)
                setError(oauthError.message)
              }
            })
        }}
      >
        {pending ? <Spinner /> : <GoogleMark />}
        {pending ? "Redirecting to Google" : "Continue with Google"}
      </Button>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Divider />
    </div>
  )
}

async function nextDestination(next?: string, type?: string) {
  const params = new URLSearchParams()
  if (next) params.set("next", next)
  if (type) params.set("type", type)
  const response = await fetch(`/api/auth/next?${params}`, { cache: "no-store" })
  const payload = (await response.json().catch(() => null)) as { redirect?: string } | null
  return payload?.redirect || "/login"
}

export function SignInForm({
  next,
  reset,
  error,
  type,
}: {
  next?: string
  reset?: boolean
  error?: string
  type?: "brand" | "creator"
}) {
  const [formError, setFormError] = useState(error ?? "")
  const [pending, setPending] = useState(false)
  return (
    <form
      method="post"
      className="grid grid-cols-1 gap-5"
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
          if (signInError || !data.session) {
            setPending(false)
            setFormError(
              signInError?.message === "Invalid login credentials"
                ? "Email or password is incorrect."
                : signInError?.message || "Email or password is incorrect."
            )
            return
          }
          window.location.assign(await nextDestination(next, type))
        })
      }}
    >
      {reset ? <Notice tone="success">Password updated. Log in with the new one.</Notice> : null}
      <GoogleAuthButton next={next} type={type} />
      <Field label="Email">
        <input name="email" type="email" required className="field" autoComplete="email" />
      </Field>
      <Field label="Password">
        <input name="password" type="password" required className="field" autoComplete="current-password" />
      </Field>
      {formError ? <Notice tone="error">{formError}</Notice> : null}
      <Button type="submit" disabled={pending}>
        {pending ? <Spinner /> : null}
        {pending ? "Logging in" : "Log in"}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-3 text-[0.8125rem]">
        <Link
          className="text-muted-foreground underline decoration-border-strong underline-offset-4 hover:text-foreground"
          href="/forgot-password"
        >
          Forgot password?
        </Link>
        <span className="text-muted-foreground">
          No account?{" "}
          <Link
            className="font-medium text-foreground underline decoration-border-strong underline-offset-4"
            href={type ? `/signup?type=${type}` : "/signup"}
          >
            Create one
          </Link>
        </span>
      </div>
      <div className="rounded-lg border border-border bg-surface-sunken px-4 py-3">
        <p className="eyebrow">Demo account</p>
        <p className="mt-1.5 font-mono text-xs leading-5 text-muted-foreground">
          {ADMIN_EMAIL}
          <br />
          {ADMIN_PASSWORD}
        </p>
      </div>
    </form>
  )
}

export function SignUpForm({ error, type }: { error?: string; type: "brand" | "creator" }) {
  const [formError, setFormError] = useState(error ?? "")
  const [pending, setPending] = useState(false)
  const emailLabel = type === "brand" ? "Work email" : "Email"
  return (
    <form
      method="post"
      className="grid grid-cols-1 gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const email = String(form.get("email") ?? "").trim()
        const password = String(form.get("password") ?? "")
        const confirm = String(form.get("confirm") ?? "")
        if (password !== confirm) {
          setFormError("Passwords do not match.")
          return
        }
        const supabase = createSupabaseBrowser()
        if (!supabase) {
          setFormError("Supabase is not configured.")
          return
        }
        setPending(true)
        setFormError("")
        void supabase.auth
          .signUp({ email, password, options: { data: { role: type } } })
          .then(async ({ data, error: signUpError }) => {
            if (signUpError) {
              setPending(false)
              setFormError(
                /already registered|already exists/i.test(signUpError.message)
                  ? "An account with that email already exists."
                  : signUpError.message
              )
              return
            }
            if (!data.session) {
              window.location.assign(
                `/login?type=${type}&error=` +
                  encodeURIComponent("Confirm your email, then log in. The account is created.")
              )
              return
            }
            window.location.assign(await nextDestination(undefined, type))
          })
      }}
    >
      <input type="hidden" name="type" value={type} />
      <GoogleAuthButton type={type} />
      <Field label={emailLabel}>
        <input name="email" type="email" required className="field" autoComplete="email" />
      </Field>
      <Field label="Password" hint="At least 8 characters.">
        <input name="password" type="password" required minLength={8} className="field" autoComplete="new-password" />
      </Field>
      <Field label="Confirm password">
        <input name="confirm" type="password" required minLength={8} className="field" autoComplete="new-password" />
      </Field>
      {formError ? <Notice tone="error">{formError}</Notice> : null}
      <Button type="submit" disabled={pending}>
        {pending ? <Spinner /> : null}
        {pending ? "Creating account" : type === "brand" ? "Create brand account" : "Create creator account"}
      </Button>
      <p className="text-[0.8125rem] text-muted-foreground">
        Already have an account?{" "}
        <Link className="font-medium text-foreground underline decoration-border-strong underline-offset-4" href={`/login?type=${type}`}>
          Log in
        </Link>
      </p>
    </form>
  )
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, null)
  const resetPath = state && state.ok && "resetPath" in state ? state.resetPath : undefined
  return (
    <form action={action} className="grid grid-cols-1 gap-5">
      <Field label="Email">
        <input name="email" type="email" required className="field" autoComplete="email" />
      </Field>
      {state && !state.ok ? <Notice tone="error">{state.error}</Notice> : null}
      {state && state.ok ? (
        <Notice tone="success" title="Reset link">
          {state.message}{" "}
          {resetPath ? (
            <Link className="underline" href={resetPath}>
              Open reset page
            </Link>
          ) : null}
        </Notice>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? <Spinner /> : null}
        {pending ? "Looking up" : "Send reset link"}
      </Button>
      <p className="text-[0.8125rem] text-muted-foreground">
        <Link className="underline decoration-border-strong underline-offset-4" href="/login">
          Back to log in
        </Link>
      </p>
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
      className="grid grid-cols-1 gap-5"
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
      <Field label="New password" hint="At least 8 characters.">
        <input
          name="password"
          type="password"
          required
          minLength={8}
          className="field"
          disabled={!ready || pending}
          autoComplete="new-password"
        />
      </Field>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button type="submit" disabled={!ready || pending}>
        {pending ? <Spinner /> : null}
        {pending ? "Saving" : "Update password"}
      </Button>
    </form>
  )
}

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, null)
  return (
    <form action={action} className="grid grid-cols-1 gap-5">
      <input type="hidden" name="token" value={token} />
      <Field label="New password" hint="At least 8 characters.">
        <input name="password" type="password" required minLength={8} className="field" autoComplete="new-password" />
      </Field>
      {state && !state.ok ? <Notice tone="error">{state.error}</Notice> : null}
      <Button type="submit" disabled={pending}>
        {pending ? <Spinner /> : null}
        {pending ? "Saving" : "Update password"}
      </Button>
    </form>
  )
}
