import { requireBrand } from "@/lib/auth"
import { brandWorkspace } from "@/lib/db/brand-account"
import { redirect } from "next/navigation"
import { BrandOnboardingForm } from "@/components/camilot/brand/onboarding-form"
import { Eyebrow } from "@/components/camilot/bits"

export const metadata = { title: "Brand onboarding" }

export default async function BrandOnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>
}) {
  const user = await requireBrand()
  const query = await searchParams
  if (user.onboardingComplete && query.edit !== "1") redirect("/brand/dashboard")
  const workspace = await brandWorkspace(user.id)
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-8">
      <header>
        <Eyebrow>Brand onboarding</Eyebrow>
        <h1 className="mt-2.5 text-[1.75rem] leading-tight sm:text-[2.125rem]">Set up the brand</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Company details first. Campaign briefs come later. You can leave and pick this up where you stopped.
        </p>
      </header>
      <BrandOnboardingForm initial={workspace.draft} step={user.onboardingStep} />
    </div>
  )
}
