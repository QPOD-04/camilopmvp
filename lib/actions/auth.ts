"use server"

import { redirect } from "next/navigation"
import { clearSessionCookie, setSessionCookie } from "@/lib/auth"
import { authenticate, createAccount, requestPasswordReset, resetPassword } from "@/lib/db/mutations"
import { failure, type ActionState } from "@/lib/actions/shared"

export async function signUpAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const result = await createAccount({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      companyName: String(formData.get("company") ?? ""),
    })
    await setSessionCookie(result.token)
  } catch (error) {
    return failure(error)
  }
  redirect("/onboarding")
}

export async function signInAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let destination = "/dashboard"
  try {
    const result = await authenticate(String(formData.get("email") ?? ""), String(formData.get("password") ?? ""))
    await setSessionCookie(result.token)
    const next = String(formData.get("next") ?? "")
    destination = next.startsWith("/") && !next.startsWith("//") ? next : result.user.onboardingComplete ? "/dashboard" : "/onboarding"
  } catch (error) {
    return failure(error)
  }
  redirect(destination)
}

export async function signOutAction() {
  await clearSessionCookie()
  redirect("/")
}

export async function forgotPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState & { resetPath?: string }> {
  try {
    const result = await requestPasswordReset(String(formData.get("email") ?? ""))
    return {
      ok: true,
      message: "Email delivery is not configured in this environment. Use the one-time link below. It expires in one hour.",
      resetPath: `/reset-password?token=${result.token}`,
    }
  } catch (error) {
    return failure(error)
  }
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await resetPassword(String(formData.get("token") ?? ""), String(formData.get("password") ?? ""))
  } catch (error) {
    return failure(error)
  }
  redirect("/login?reset=1")
}
