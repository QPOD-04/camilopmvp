"use server"

import { redirect } from "next/navigation"
import { requestPasswordReset, resetPassword } from "@/lib/db/mutations"
import { failure, type ActionState } from "@/lib/actions/shared"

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
