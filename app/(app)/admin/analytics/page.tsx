import { requireAdmin } from "@/lib/auth"
import { adminOverviewStats } from "@/lib/db/admin-modules"
import { analyticsEventCounts } from "@/lib/product/admin"
import { NO_VALUE, showNumber } from "@/lib/admin/display"
import { EmptyState, PageHeader, Panel, Section } from "@/components/camilot/bits"

export const metadata = { title: "Analytics" }

export default async function AdminAnalyticsPage() {
  const admin = await requireAdmin()
  if (!admin) return null
  const [stats, events] = await Promise.all([adminOverviewStats(), analyticsEventCounts()])
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Insight" title="Analytics" description="Row counts and recorded product events only." />
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {[
          { label: "Accounts", value: showNumber(stats.users) },
          { label: "Brands", value: showNumber(stats.brands) },
          { label: "Campaigns", value: showNumber(stats.campaigns) },
          { label: "Creators", value: showNumber(stats.creators) },
          { label: "Performance snapshots", value: showNumber(stats.performanceRows) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <p className="mt-1 text-2xl tabular-nums">{item.value}</p>
          </div>
        ))}
      </section>
      <Section title="Recorded events">
        {events.length === 0 ? (
          <EmptyState title="No analytics events yet." body="Signup, campaign, and conversion events are stored when they happen." />
        ) : (
          <ul className="grid gap-2 text-sm">
            {events.map((row) => (
              <li key={row.name} className="flex justify-between border-b border-border py-2">
                <span>{row.name}</span>
                <span className="tabular-nums">{row.count}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Panel tone="sunken">
        <p className="text-sm text-muted-foreground">
          Rates and trends that need a time window are marked {NO_VALUE} until enough events exist to compute them.
        </p>
      </Panel>
    </div>
  )
}
