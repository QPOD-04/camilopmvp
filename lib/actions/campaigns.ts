"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin, requireUser } from "@/lib/auth"
import type { CampaignPatch } from "@/lib/db/mutations"
import {
  activateCreators,
  addAdminNote,
  adminAssignCreator,
  adminUpdateRequest,
  createManagedRequest,
  forceCreditCycle,
  generateCampaign,
  importCreators,
  publishSourcing,
  removeCreator,
  saveCreator,
  setCampaignMode,
  setCreatorSaved,
  setShortlist,
  setWorkflow,
  updateCampaign,
} from "@/lib/db/mutations"
import type { CreatorInput, ManagedStatus, WorkflowStatus } from "@/lib/domain/types"
import { failure } from "@/lib/actions/shared"

export async function saveCampaignAction(campaignId: string, patch: CampaignPatch) {
  const user = await requireUser()
  try {
    const campaign = await updateCampaign(user.id, campaignId, patch)
    return { ok: true as const, campaign }
  } catch (error) {
    return failure(error)
  }
}

export async function generateStrategyAction(campaignId: string) {
  const user = await requireUser()
  try {
    const campaign = await generateCampaign(user.id, campaignId)
    revalidatePath(`/campaigns/${campaignId}`)
    return { ok: true as const, status: campaign.status }
  } catch (error) {
    return failure(error, "Strategy generation failed. Your draft is still here.")
  }
}

export async function toggleSaveAction(creatorId: string, saved: boolean) {
  const user = await requireUser()
  try {
    await setCreatorSaved(user.id, creatorId, saved)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function shortlistAction(campaignId: string, creatorId: string, shortlisted: boolean) {
  const user = await requireUser()
  try {
    await setShortlist(user.id, campaignId, creatorId, shortlisted)
    revalidatePath(`/campaigns/${campaignId}`)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function activateAction(campaignId: string, creatorIds: string[]) {
  const user = await requireUser()
  try {
    const result = await activateCreators(user.id, campaignId, creatorIds)
    revalidatePath(`/campaigns/${campaignId}`)
    revalidatePath("/credits")
    revalidatePath("/dashboard")
    return { ok: true as const, ...result }
  } catch (error) {
    return failure(error)
  }
}

export async function workflowAction(campaignId: string, creatorId: string, status: WorkflowStatus) {
  const user = await requireUser()
  try {
    await setWorkflow(user.id, campaignId, creatorId, status)
    revalidatePath(`/campaigns/${campaignId}`)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function modeAction(campaignId: string, mode: "self_serve" | "managed") {
  const user = await requireUser()
  try {
    await setCampaignMode(user.id, campaignId, mode)
    revalidatePath(`/campaigns/${campaignId}`)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function managedRequestAction(formData: FormData) {
  const user = await requireUser()
  try {
    const request = await createManagedRequest(user.id, {
      campaignId: String(formData.get("campaignId") ?? ""),
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      budget: Number(formData.get("budget") ?? 0),
      currency: String(formData.get("currency") ?? "INR") === "USD" ? "USD" : "INR",
      creatorCount: Number(formData.get("creatorCount") ?? 0),
      deadline: String(formData.get("deadline") ?? ""),
      requirements: String(formData.get("requirements") ?? ""),
      notes: String(formData.get("notes") ?? ""),
    })
    revalidatePath(`/campaigns/${request.campaignId}`)
    revalidatePath("/admin/requests")
    return { ok: true as const, id: request.id }
  } catch (error) {
    return failure(error)
  }
}

export async function adminRequestStatusAction(requestId: string, status: ManagedStatus) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access only." }
  try {
    await adminUpdateRequest(status, requestId)
    revalidatePath("/admin/requests")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function adminNoteAction(targetType: "campaign" | "request" | "user" | "creator", targetId: string, body: string) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access only." }
  try {
    await addAdminNote(admin.id, targetType, targetId, body)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function adminPublishAction(campaignId: string) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access only." }
  try {
    await publishSourcing(campaignId)
    revalidatePath(`/campaigns/${campaignId}`)
    revalidatePath("/admin/campaigns")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function adminAssignAction(campaignId: string, creatorId: string) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access only." }
  try {
    await adminAssignCreator(campaignId, creatorId)
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}

export async function adminSaveCreatorAction(input: CreatorInput, creatorId?: string) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access only." }
  try {
    const creator = await saveCreator(input, creatorId)
    revalidatePath("/admin/creators")
    return { ok: true as const, id: creator.id }
  } catch (error) {
    return failure(error)
  }
}

export async function adminDeleteCreatorAction(creatorId: string) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access only." }
  try {
    const result = await removeCreator(creatorId)
    revalidatePath("/admin/creators")
    return { ok: true as const, result }
  } catch (error) {
    return failure(error)
  }
}

export async function adminImportAction(rows: CreatorInput[]) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access only." }
  try {
    const result = await importCreators(rows)
    revalidatePath("/admin/creators")
    return { ok: true as const, ...result }
  } catch (error) {
    return failure(error)
  }
}

export async function adminExpireCreditsAction(userId: string) {
  const admin = await requireAdmin()
  if (!admin) return { ok: false as const, error: "Admin access only." }
  try {
    await forceCreditCycle(userId)
    revalidatePath("/admin/users")
    revalidatePath("/credits")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}
