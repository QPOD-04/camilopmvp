import { adminOverview } from "@/lib/db/queries"
import { Metric, MetricRail, MetricRailItem, PageHeader } from "@/components/camilot/bits"

export const metadata = { title: "Admin" }

export default async function AdminHome() {
  const data = await adminOverview()
  const tiles = [
    { label: "Users", value: data.users, href: "/admin/users", hint: "Brand and operator accounts" },
    { label: "Campaigns", value: data.campaigns, href: "/admin/campaigns", hint: "Across all accounts" },
    { label: "Awaiting sourcing", value: data.sourcing, href: "/admin/campaigns", hint: "Need a shortlist" },
    { label: "Open requests", value: data.requests, href: "/admin/requests", hint: "Specialist handovers" },
  ]
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Operator desk"
        title="Camilot operations"
        description={`${data.creators} active creator records, including fictional demo profiles.`}
      />
      <MetricRail columns={4}>
        {tiles.map((tile) => (
          <MetricRailItem key={tile.label} className="p-0">
            <a href={tile.href} className="block p-5 transition-colors duration-150 hover:bg-muted/50">
              <Metric label={tile.label} value={tile.value} hint={tile.hint} />
            </a>
          </MetricRailItem>
        ))}
      </MetricRail>
    </div>
  )
}
