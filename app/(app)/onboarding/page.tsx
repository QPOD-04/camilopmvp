import { requireUser } from "@/lib/auth"
import { dashboardData } from "@/lib/db/queries"
import { OnboardingForm } from "@/components/cadence/onboarding-form"

export const metadata = { title: "Brand" }

export default async function OnboardingPage() {
  const user = await requireUser()
  const data = await dashboardData(user.id)
  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-sm text-muted-foreground">Step 1</p>
      <h1 className="mt-2 text-4xl md:text-5xl">Tell us about the brand</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
        Paste a site, upload a document, or describe the product. You will review every field before it is used.
      </p>
      <div className="mt-8">
        <OnboardingForm companyName={data.brand?.profile.brandName || user.companyName} />
      </div>
    </div>
  )
}
