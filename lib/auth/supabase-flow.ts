import { NextResponse } from "next/server"
import { safeNextPath } from "@/lib/auth"
import { formErrorPath } from "@/lib/auth/form-post"
import { ensureProfile } from "@/lib/db/profile"
import { AppError } from "@/lib/db/mutations"
import { createSupabaseServer } from "@/lib/supabase/server"

export function wantsAuthJson(request: Request) {
  return (request.headers.get("accept") ?? "").includes("application/json")
}

function safePath(path: string) {
  return path.startsWith("/") && !path.startsWith("//") ? path : "/dashboard"
}

function redirectTo(request: Request, path: string) {
  const safe = safePath(path)
  // The preview iframe drops the navigation that follows a form 303, so the
  // login document stays put even after the session cookie is stored. A fetch
  // from the page stores that cookie, then assigns the next URL itself.
  if (wantsAuthJson(request)) {
    return NextResponse.json({ ok: true, redirect: safe }, { headers: { "cache-control": "no-store" } })
  }
  const html = `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${safe}"><script>location.replace(${JSON.stringify(safe)})</script>`
  return new NextResponse(html, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  })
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
    return redirectTo(_request, `/login?error=${encodeURIComponent("Confirm your email, then log in. The Supabase account is created.")}`)
  }
  await ensureProfile(supabase, data.user)
  return redirectTo(_request, "/onboarding")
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
  return redirectTo(_request, destination)
}

export async function supabaseSignOut(request: Request) {
  const supabase = await createSupabaseServer()
  if (supabase) await supabase.auth.signOut()
  return redirectTo(request, "/")
}

export function supabaseAuthErrorResponse(request: Request, path: string, error: unknown, extra?: Record<string, string>) {
  if (wantsAuthJson(request)) {
    const message = error instanceof AppError ? error.message : "Something went wrong. Try again."
    return NextResponse.json({ ok: false, error: message.slice(0, 180) }, { status: 400, headers: { "cache-control": "no-store" } })
  }
  return new NextResponse(null, { status: 303, headers: { Location: formErrorPath(path, error, extra) } })
}
