"use client"

import Link from "next/link"
import { useActionState } from "react"
import { forgotPasswordAction, resetPasswordAction, signInAction, signUpAction } from "@/lib/actions/auth"
import { Notice } from "@/components/cadence/bits"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

export function SignInForm({ next, reset }: { next?: string; reset?: boolean }) {
  const [state, action, pending] = useActionState(signInAction, null)
  return (
    <form action={action} className="grid gap-4">
      {reset ? <Notice tone="success">Password updated. Log in with the new one.</Notice> : null}
      <input type="hidden" name="next" value={next ?? ""} />
      <label className="grid gap-2"><Label>Email</Label><input name="email" type="email" required className="field" /></label>
      <label className="grid gap-2"><Label>Password</Label><input name="password" type="password" required className="field" /></label>
      {state && !state.ok ? <Notice tone="error">{state.error}</Notice> : null}
      <Button type="submit" disabled={pending} className="h-10">{pending ? "Checking…" : "Log in"}</Button>
      <p className="text-sm text-muted-foreground">No account? <Link className="underline" href="/signup">Create one</Link> · <Link className="underline" href="/forgot-password">Reset password</Link></p>
      <p className="rounded-xl bg-muted px-3 py-2 text-xs leading-5 text-muted-foreground">Local demo admin: admin@cadence.test · Cadence-Admin-2026</p>
    </form>
  )
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUpAction, null)
  return (
    <form action={action} className="grid gap-4">
      <label className="grid gap-2"><Label>Your name</Label><input name="name" required className="field" /></label>
      <label className="grid gap-2"><Label>Work email</Label><input name="email" type="email" required className="field" /></label>
      <label className="grid gap-2"><Label>Company</Label><input name="company" required className="field" /></label>
      <label className="grid gap-2"><Label>Password</Label><input name="password" type="password" required minLength={8} className="field" /></label>
      {state && !state.ok ? <Notice tone="error">{state.error}</Notice> : null}
      <Button type="submit" disabled={pending} className="h-10">{pending ? "Creating…" : "Create account"}</Button>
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
