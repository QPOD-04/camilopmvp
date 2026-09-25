import { requireCreator } from "@/lib/auth"
import { creatorWorkspace } from "@/lib/db/creator-account"
import { redirect } from "next/navigation"
import { CreatorOnboardingForm } from "@/components/camilot/creator/onboarding-form"
import { Eyebrow } from "@/components/camilot/bits"

export const metadata = { title: "Creator onboarding" }

export default async function CreatorOnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>
}) {
  const user = await requireCreator()
  const query = await searchParams
  if (user.onboardingComplete && query.edit !== "1") redirect("/creator/dashboard")
  const workspace = await creatorWorkspace(user.id)
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-8">
      <header>
        <Eyebrow>Creator onboarding</Eyebrow>
        <h1 className="mt-2.5 text-[1.75rem] leading-tight sm:text-[2.125rem]">Build your creator profile</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Progress is saved as you go. If you leave, you return to the same step.
        </p>
      </header>
      <CreatorOnboardingForm initial={workspace.draft} step={user.onboardingStep} linkStatus={workspace.linkStatus} />
    </div>
  )
}
