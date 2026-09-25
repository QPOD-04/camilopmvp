"use server"

/**
 * Server actions for the admin creator record.
 *
 * Every action starts with requireAdmin(), which redirects a brand session away before any
 * argument is read. The underlying writes go through the request-scoped Supabase client, so
 * row level security is a second gate on the admin-only tables even if this one were bypassed.
 */

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth"
import { failure } from "@/lib/actions/shared"
import {
  archiveCreator,
  restoreCreator,
  saveCreatorProfile,
  saveInternalNotes,
  setBlacklist,
  setVerificationStatus,
  type CreatorProfileInput,
  type VerificationStatusValue,
} from "@/lib/db/admin-creator-edit"

/** The profile page and the database list both show whatever changed, so both are revalidated. */
function refresh(creatorId: string, creatorCode?: string) {
  revalidatePath("/admin/creators")
  revalidatePath(`/admin/creators/${creatorId}`)
  revalidatePath(`/admin/creators/${creatorId}/edit`)
  if (creatorCode) {
    revalidatePath(`/admin/creators/${creatorCode}`)
    revalidatePath(`/admin/creators/${creatorCode}/edit`)
  }
}

export async function saveCreatorProfileAction(creatorId: string, input: CreatorProfileInput) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access is required." }
  try {
    const result = await saveCreatorProfile(creatorId, input, { id: admin.id, name: admin.name })
    refresh(creatorId, result.creatorCode)
    return {
      ok: true as const,
      message: result.incompletePlatforms
        ? `Saved. ${result.incompletePlatforms} platform ${result.incompletePlatforms === 1 ? "block was" : "blocks were"} skipped because a channel name or URL was missing.`
        : "Creator profile saved.",
    }
  } catch (error) {
    return failure(error)
  }
}

export async function archiveCreatorAction(creatorId: string, reason?: string) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access is required." }
  try {
    const result = await archiveCreator(creatorId, { id: admin.id, name: admin.name }, reason)
    refresh(creatorId)
    return {
      ok: true as const,
      message: result.alreadyArchived
        ? "This creator was already archived."
        : "Creator archived. Performance history is unchanged.",
    }
  } catch (error) {
    return failure(error)
  }
}

export async function restoreCreatorAction(creatorId: string) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access is required." }
  try {
    await restoreCreator(creatorId, { id: admin.id, name: admin.name })
    refresh(creatorId)
    return { ok: true as const, message: "Creator restored to active." }
  } catch (error) {
    return failure(error)
  }
}

export async function setVerificationStatusAction(creatorId: string, status: VerificationStatusValue) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access is required." }
  try {
    await setVerificationStatus(creatorId, status, { id: admin.id, name: admin.name })
    refresh(creatorId)
    return { ok: true as const, message: `Verification set to ${status}.` }
  } catch (error) {
    return failure(error)
  }
}

export async function setBlacklistAction(creatorId: string, blacklisted: boolean, reason: string | null) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access is required." }
  try {
    await setBlacklist(creatorId, blacklisted, reason, { id: admin.id, name: admin.name })
    refresh(creatorId)
    return {
      ok: true as const,
      message: blacklisted ? "Creator marked as blacklisted." : "Blacklist mark removed.",
    }
  } catch (error) {
    return failure(error)
  }
}

export async function saveInternalNotesAction(creatorId: string, notes: string) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access is required." }
  try {
    await saveInternalNotes(creatorId, notes, { id: admin.id, name: admin.name })
    refresh(creatorId)
    return { ok: true as const, message: "Internal notes saved." }
  } catch (error) {
    return failure(error)
  }
}
