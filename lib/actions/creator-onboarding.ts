"use server"

import { revalidatePath } from "next/cache"
import { requireCreator } from "@/lib/auth"
import { failure } from "@/lib/actions/shared"
import { saveCreatorOnboarding } from "@/lib/db/creator-account"
import { parseCreatorDraft, type CreatorOnboardingDraft } from "@/lib/onboarding/drafts"

export async function saveCreatorOnboardingAction(input: {
  draft: CreatorOnboardingDraft
  step: number
  complete?: boolean
}) {
  try {
    const user = await requireCreator()
    const draft = parseCreatorDraft(input.draft)
    if (input.complete && !draft.fullName.trim()) {
      return { ok: false as const, error: "Add your name to finish onboarding." }
    }
    const link = await saveCreatorOnboarding(user.id, draft, {
      step: input.step,
      complete: Boolean(input.complete),
    })
    revalidatePath("/creator")
    return { ok: true as const, link }
  } catch (error) {
    return failure(error)
  }
}
