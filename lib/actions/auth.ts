"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { requestPasswordReset, resetPassword } from "@/lib/db/mutations"
import { supabaseReady } from "@/lib/db/provider"
import { failure, type ActionState } from "@/lib/actions/shared"
import { createSupabaseServer } from "@/lib/supabase/server"

export async function forgotPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState & { resetPath?: string }> {
  try {
    const email = String(formData.get("email") ?? "")
    if (await supabaseReady()) {
      const supabase = await createSupabaseServer()
      if (!supabase) return failure(new Error("Supabase is not configured."))
      const origin = (await headers()).get("origin") ?? ""
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: origin ? `${origin}/reset-password` : undefined,
      })
      if (error) return failure(error)
      return { ok: true, message: "If an account exists for that email, a reset link is on its way." }
    }
    try {
      const result = await requestPasswordReset(email)
      return {
        ok: true,
        message: "If an account exists for that email, use the one-time link. It expires in one hour.",
        resetPath: `/reset-password?token=${result.token}`,
      }
    } catch {
      return { ok: true, message: "If an account exists for that email, a reset link is on its way." }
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
