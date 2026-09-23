"use server"

import { revalidatePath } from "next/cache"
import { requireUser } from "@/lib/auth"
import { updateProfile } from "@/lib/db/mutations"
import { failure } from "@/lib/actions/shared"

export async function updateProfileAction(_prev: { ok: false; error: string } | null, formData: FormData) {
  const user = await requireUser()
  try {
    await updateProfile(user.id, {
      name: String(formData.get("name") ?? ""),
      companyName: String(formData.get("company") ?? ""),
    })
    revalidatePath("/settings")
    return null
  } catch (error) {
    return failure(error)
  }
}
