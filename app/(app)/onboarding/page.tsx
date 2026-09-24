import { requireUser } from "@/lib/auth"
import { APP_NAME, APP_PROMISE } from "@/lib/domain/constants"
import { brandFor } from "@/lib/db/queries"
import { Eyebrow } from "@/components/camilot/bits"
import { OnboardingForm } from "@/components/camilot/onboarding-form"

export const metadata = { title: "Brand" }

const BEATS = [
  { title: "Tell us about the brand", detail: "A site, a deck, or a paragraph. You review every field." },
  { title: "Brief a campaign", detail: "Goal, audience, budget, timing. Four short steps." },
  { title: "Get the strategy", detail: `${APP_NAME} writes the plan and scores creators against it.` },
]

export default async function OnboardingPage() {
  const user = await requireUser()
  const brand = await brandFor(user.id)
  return (
    <div className="mx-auto grid grid-cols-1 max-w-5xl gap-10">
      <header>
        <Eyebrow>Step 1 of 3</Eyebrow>
        <h1 className="mt-2.5 text-[1.75rem] leading-[1.1] sm:text-[2.125rem] lg:text-[2.75rem]">
          Tell us about the brand
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
          {APP_PROMISE} Start by giving {APP_NAME} the product. Paste a site, upload a document, or describe
          it — you will review every field before it is used.
        </p>
      </header>

      <ol className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
        {BEATS.map((beat, index) => (
          <li key={beat.title} className="bg-card p-5">
            <span
              className={
                index === 0
                  ? "num grid size-6 place-items-center rounded-full bg-coral text-[0.6875rem] font-semibold text-white"
                  : "num grid size-6 place-items-center rounded-full border border-border text-[0.6875rem] font-semibold text-subtle"
              }
            >
              {index + 1}
            </span>
            <p className="mt-3 text-sm font-medium">{beat.title}</p>
            <p className="mt-1 text-[0.8125rem] leading-6 text-muted-foreground">{beat.detail}</p>
          </li>
        ))}
      </ol>

      <OnboardingForm companyName={brand?.profile.brandName || user.companyName} />
    </div>
  )
}
