"use server"

import { revalidatePath } from "next/cache"
import { requireUser } from "@/lib/auth"
import { failure } from "@/lib/actions/shared"
import { createSupabaseServer } from "@/lib/supabase/server"

export async function updateAccountAction(input: { name: string; companyName?: string }) {
  try {
    const user = await requireUser()
    const name = input.name.trim()
    if (!name) return { ok: false as const, error: "Name is required." }
    const supabase = await createSupabaseServer()
    if (!supabase) return { ok: false as const, error: "Supabase is not configured." }
    const payload: Record<string, string> = { name }
    if (user.role !== "creator") payload.company_name = (input.companyName ?? "").trim()
    const result = await supabase.from("users").update(payload).eq("id", user.id)
    if (result.error) return { ok: false as const, error: "Could not save account details." }
    revalidatePath("/brand/settings")
    revalidatePath("/creator/settings")
    revalidatePath("/settings")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function updatePasswordAction(input: { password: string }) {
  try {
    await requireUser()
    if (input.password.length < 8) return { ok: false as const, error: "Use at least 8 characters for the password." }
    const supabase = await createSupabaseServer()
    if (!supabase) return { ok: false as const, error: "Supabase is not configured." }
    const result = await supabase.auth.updateUser({ password: input.password })
    if (result.error) return { ok: false as const, error: "Could not update the password. Try signing in again." }
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function updateNotificationPrefsAction(input: { product: boolean; campaigns: boolean }) {
  try {
    const user = await requireUser()
    const supabase = await createSupabaseServer()
    if (!supabase) return { ok: false as const, error: "Supabase is not configured." }
    const result = await supabase
      .from("users")
      .update({ settings: { notifications: input } })
      .eq("id", user.id)
    if (result.error) return { ok: false as const, error: "Could not save notification preferences." }
    revalidatePath("/brand/settings")
    revalidatePath("/creator/settings")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}
