import { requireAdmin } from "@/lib/auth"
import { PageHeader } from "@/components/camilot/bits"
import { ModuleFoundation } from "@/components/camilot/admin/module-foundation"

export const metadata = { title: "Clipping" }

const CAPABILITIES = [
  {
    name: "Clipping campaigns",
    detail: "A brand's source footage, usage rules and the payout rate per thousand views.",
    blockedOn: "a clipping_campaigns table",
  },
  {
    name: "Clipper roster",
    detail: "Creators accepted onto a clipping campaign and the accounts they post from.",
    blockedOn: "clipping enrolment storage",
  },
  {
    name: "Clip submissions",
    detail: "Submitted clips with their live URLs, review state and rejection reasons.",
    blockedOn: "clip submission storage",
  },
  {
    name: "View verification and payouts",
    detail: "Verified view counts per clip and the payout each clipper has earned.",
    blockedOn: "platform view retrieval and the payments integration",
  },
]

export default async function AdminClippingPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Distribution"
        title="Clipping"
        description="Pay-per-view clipping campaigns, from footage upload through to verified payouts."
      />
      <ModuleFoundation
        summary="No clipping campaign, clip or payout exists in Camilot yet."
        capabilities={CAPABILITIES}
        dependsOn="The creator database already records whether a creator is available for clipping, so the roster can draw on it once clipping campaigns exist."
      />
    </div>
  )
}
