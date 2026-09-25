import { requireAdmin } from "@/lib/auth"
import { PageHeader } from "@/components/camilot/bits"
import { ModuleFoundation } from "@/components/camilot/admin/module-foundation"

export const metadata = { title: "Affiliate" }

const CAPABILITIES = [
  {
    name: "Affiliate programs",
    detail: "A brand's commission structure, payout terms and the creators enrolled in it.",
    blockedOn: "an affiliate_programs table",
  },
  {
    name: "Tracking links and codes",
    detail: "Per-creator links and discount codes issued against a program.",
    blockedOn: "link generation and a redirect endpoint",
  },
  {
    name: "Click and conversion attribution",
    detail: "Clicks, orders and revenue attributed back to the creator who drove them.",
    blockedOn: "a tracking endpoint and a conversion webhook from the brand's store",
  },
  {
    name: "Commission ledger and payouts",
    detail: "What each creator has earned, what has been approved and what has been paid.",
    blockedOn: "attribution data and the payments integration",
  },
]

export default async function AdminAffiliatePage() {
  const admin = await requireAdmin()
  if (!admin) return null

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Revenue"
        title="Affiliate"
        description="Commission-based creator partnerships, from program setup through to payout."
      />
      <ModuleFoundation
        summary="No affiliate program, link or commission exists in Camilot yet."
        capabilities={CAPABILITIES}
        dependsOn="Creators already carry an affiliate availability flag and a commission preference from the creator database, so enrolment can read from there once programs exist."
      />
    </div>
  )
}
