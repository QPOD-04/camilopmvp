"use server"

import { revalidatePath } from "next/cache"
import { requireBrand } from "@/lib/auth"
import { failure } from "@/lib/actions/shared"
import { saveBrandOnboarding } from "@/lib/db/brand-account"
import { parseBrandDraft, type BrandOnboardingDraft } from "@/lib/onboarding/drafts"

export async function saveBrandOnboardingAction(input: {
  draft: BrandOnboardingDraft
  step: number
  complete?: boolean
}) {
  try {
    const user = await requireBrand()
    if (input.complete && !input.draft.companyName.trim()) {
      return { ok: false as const, error: "Add a company or brand name to finish." }
    }
    await saveBrandOnboarding(user.id, parseBrandDraft(input.draft), {
      step: input.step,
      complete: Boolean(input.complete),
    })
    revalidatePath("/brand")
    return { ok: true as const }
  } catch (error) {
    return failure(error)
  }
}
