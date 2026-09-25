import { requireAdmin } from "@/lib/auth"
import { adminOverviewStats } from "@/lib/db/admin-modules"
import { NO_VALUE, showNumber } from "@/lib/admin/display"
import { PageHeader, Panel } from "@/components/camilot/bits"
import { ModuleFoundation } from "@/components/camilot/admin/module-foundation"

export const metadata = { title: "Analytics" }

const CAPABILITIES = [
  {
    name: "Platform funnel",
    detail: "Signup to onboarding to first campaign to sourcing request, measured over time.",
    blockedOn: "event capture on the brand journey",
  },
  {
    name: "Creator supply health",
    detail: "Coverage by category, tier and geography against what campaigns are asking for.",
    blockedOn: "a record of campaign requirements versus what was matched",
  },
  {
    name: "Campaign outcome benchmarks",
    detail: "Median views, engagement and cost per outcome by category and tier.",
    blockedOn: "creator_performance rows",
  },
  {
    name: "Revenue and retention",
    detail: "Credit consumption, plan upgrades and repeat campaign rate per brand.",
    blockedOn: "the payments integration",
  },
]

/**
 * Analytics foundation.
 *
 * Only row counts are reported. Rates, trends and funnels need event capture that does not
 * exist, so they are named and marked unavailable rather than computed from a single snapshot
 * and presented as a trend.
 */
export default async function AdminAnalyticsPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  const stats = await adminOverviewStats()

  const measured = [
    { label: "Accounts", value: showNumber(stats.users) },
    { label: "Brands onboarded", value: showNumber(stats.brands) },
    { label: "Campaigns created", value: showNumber(stats.campaigns) },
    { label: "Creators in database", value: showNumber(stats.creators) },
    { label: "Creators reaching discovery", value: showNumber(stats.creatorsDiscoverable) },
    { label: "Deliverable outcomes recorded", value: showNumber(stats.performanceRows) },
  ]

  const unavailable = [
    "Signup to first campaign conversion",
    "Time to shortlist",
    "Shortlist acceptance rate",
    "Cost per thousand views",
    "Creator response rate",
    "Repeat campaign rate",
  ]

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Insight"
        title="Analytics"
        description="Counts Camilot can stand behind today, and the measurements that need event capture first."
      />

      <section className="grid grid-cols-1 gap-3">
        <h2 className="text-lg">Measured now</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {measured.map((item) => (
            <div key={item.label} className="rounded-xl border border-border bg-surface p-4">
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className="mt-1 text-2xl tabular-nums">{item.value}</p>
            </div>
          ))}
        </div>
      </section>

      <Panel tone="sunken">
        <h2 className="text-lg">Not measurable yet</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Each of these needs events Camilot does not record. They show {NO_VALUE} rather than an estimate.
        </p>
        <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {unavailable.map((metric) => (
            <li
              key={metric}
              className="flex items-baseline justify-between gap-4 rounded-xl border border-border bg-surface px-3.5 py-3 text-[0.8125rem]"
            >
              <span>{metric}</span>
              <span className="num text-subtle">{NO_VALUE}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <ModuleFoundation
        summary="The counts above are real. Funnels, rates and trends are not built."
        capabilities={CAPABILITIES}
      />
    </div>
  )
}
