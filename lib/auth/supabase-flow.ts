import { NextResponse } from "next/server"
import { safeNextPath } from "@/lib/auth"
import { formErrorPath } from "@/lib/auth/form-post"
import { ensureProfile } from "@/lib/db/profile"
import { AppError } from "@/lib/db/mutations"
import { createSupabaseServer } from "@/lib/supabase/server"

function redirectTo(path: string) {
  return new NextResponse(null, { status: 303, headers: { Location: path } })
}

function authError(error: { message: string }) {
  const message = /already registered|already exists/i.test(error.message)
    ? "An account with that email already exists."
    : /invalid login|invalid credentials/i.test(error.message)
      ? "Email or password is incorrect."
      : /email not confirmed/i.test(error.message)
        ? "Confirm your email, then log in."
        : error.message
  return new AppError(message)
}

export async function supabaseSignUp(_request: Request, formData: FormData) {
  const name = String(formData.get("name") ?? "").trim()
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const companyName = String(formData.get("company") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  if (!name || !companyName) throw new AppError("Name and company are required.")
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError("Enter a valid email address.")
  if (password.length < 8) throw new AppError("Use at least 8 characters for the password.")

  const supabase = await createSupabaseServer()
  if (!supabase) throw new AppError("Supabase is not configured.")
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name, company_name: companyName } },
  })
  if (error) throw authError(error)
  if (!data.user) throw new AppError("The account could not be created.")
  if (!data.session) {
    return redirectTo(`/login?error=${encodeURIComponent("Confirm your email, then log in. The Supabase account is created.")}`)
  }
  await ensureProfile(supabase, data.user)
  return redirectTo("/onboarding")
}

export async function supabaseSignIn(_request: Request, formData: FormData) {
  const next = safeNextPath(String(formData.get("next") ?? ""))
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const password = String(formData.get("password") ?? "")
  const supabase = await createSupabaseServer()
  if (!supabase) throw new AppError("Supabase is not configured.")
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw authError(error)
  if (!data.user) throw new AppError("Email or password is incorrect.")
  const profile = await ensureProfile(supabase, data.user)
  const destination = next || (profile.onboarding_complete ? "/dashboard" : "/onboarding")
  return redirectTo(destination)
}

export async function supabaseSignOut() {
  const supabase = await createSupabaseServer()
  if (supabase) await supabase.auth.signOut()
  return redirectTo("/")
}

export function supabaseAuthErrorResponse(path: string, error: unknown, extra?: Record<string, string>) {
  return new NextResponse(null, { status: 303, headers: { Location: formErrorPath(path, error, extra) } })
}
