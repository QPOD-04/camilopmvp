import { requireAdmin } from "@/lib/auth"
import { adminOverviewStats } from "@/lib/db/admin-modules"
import { showNumber } from "@/lib/admin/display"
import { PageHeader, Panel } from "@/components/camilot/bits"
import { ModuleFoundation } from "@/components/camilot/admin/module-foundation"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Admin controls" }

const CAPABILITIES = [
  {
    name: "Role and permission management",
    detail: "Split admin into roles so a sourcing operator cannot change plans or read every note.",
    blockedOn: "a permissions model beyond the current brand/admin split",
  },
  {
    name: "Credit and plan adjustments",
    detail: "Grant or reclaim credits with a reason, recorded in the admin log.",
    blockedOn: "an adjustment form writing to credit_transactions",
  },
  {
    name: "Impersonation with audit",
    detail: "Open a brand's view read-only to reproduce a reported problem.",
    blockedOn: "a scoped session mechanism and audit entries",
  },
  {
    name: "Data requests",
    detail: "Export or delete a brand's or creator's data on request.",
    blockedOn: "an export endpoint and a retention policy",
  },
]

export default async function AdminControlsPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  const stats = await adminOverviewStats()

  const links = [
    { label: "Users", href: "/admin/users", hint: `${showNumber(stats.users)} accounts`, built: true },
    { label: "Requests", href: "/admin/requests", hint: `${showNumber(stats.openRequests)} open`, built: true },
    { label: "Feature flags", href: "/admin/controls/flags", hint: "Roll modules out gradually", built: true },
    { label: "Admin log", href: "/admin/controls/log", hint: "Recorded admin actions", built: true },
  ]

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Governance"
        title="Admin controls"
        description="Account access, feature rollout and the record of what operators changed."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {links.map((link) => (
          <Panel key={link.label} className="flex items-center justify-between gap-4">
            <div>
              <p className="font-medium">{link.label}</p>
              <p className="mt-1 text-[0.8125rem] text-muted-foreground">{link.hint}</p>
            </div>
            <Button nativeButton={false} variant="outline" size="sm" render={<a href={link.href} />}>
              Open
            </Button>
          </Panel>
        ))}
      </div>

      <ModuleFoundation
        summary="User management, request handling, flags and the admin log are real. The controls below are not built."
        capabilities={CAPABILITIES}
      />
    </div>
  )
}
