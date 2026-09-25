import { requireAdmin } from "@/lib/auth"
import { adminOverviewStats } from "@/lib/db/admin-modules"
import { NO_VALUE, showNumber } from "@/lib/admin/display"
import { Notice, PageHeader, Panel } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Admin overview" }

/**
 * Admin overview.
 *
 * Structure only in the sense the specification means: it presents no modelled figures,
 * health scores or trends. Every tile is a row count that exists right now, and anything the
 * platform cannot yet measure is named as such instead of being filled with a zero.
 */
const NOT_MEASURED = [
  { label: "Campaign spend and ROI", why: "Payments and campaign reporting are not wired into a ledger yet." },
  { label: "Affiliate revenue", why: "The affiliate system has no storage yet." },
  { label: "Clipping output", why: "The clipping system has no storage yet." },
  { label: "Creator reliability scores", why: "No campaign has recorded deliverable outcomes yet." },
]

export default async function AdminOverviewPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  const stats = await adminOverviewStats()

  const groups: { title: string; href: string; tiles: { label: string; value: number; hint?: string }[] }[] = [
    {
      title: "Creator network",
      href: "/admin/creators",
      tiles: [
        { label: "Creators in database", value: stats.creators },
        {
          label: "Discoverable by brands",
          value: stats.creatorsDiscoverable,
          hint: "Have a follower count, so they reach matching",
        },
        { label: "Platform channels", value: stats.platformRows },
        { label: "CSV imports run", value: stats.imports },
      ],
    },
    {
      title: "Demand",
      href: "/admin/campaigns",
      tiles: [
        { label: "Accounts", value: stats.users },
        { label: "Brands", value: stats.brands },
        { label: "Campaigns", value: stats.campaigns },
        { label: "Awaiting sourcing", value: stats.campaignsSourcing, hint: "Need a shortlist" },
      ],
    },
  ]

  const backlog = stats.creators - stats.creatorsDiscoverable

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Operator desk"
        title="Overview"
        description="Where Camilot's data actually stands. Only counts of records that exist are shown."
      />

      {backlog > 0 ? (
        <Notice
          tone="warning"
          title={
            backlog === 1
              ? "1 creator is not discoverable yet"
              : `${showNumber(backlog)} creators are not discoverable yet`
          }
        >
          {backlog === 1 ? "This creator was" : "These creators were"} imported without a follower count, so
          {backlog === 1 ? " it has" : " they have"} no metrics row and brand matching skips
          {backlog === 1 ? " it" : " them"}. Import the missing follower numbers to bring
          {backlog === 1 ? " it" : " them"} into discovery.
        </Notice>
      ) : null}

      {groups.map((group) => (
        <section key={group.title} className="grid grid-cols-1 gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg">{group.title}</h2>
            <Button nativeButton={false} variant="link" size="sm" render={<a href={group.href} />}>
              Open
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {group.tiles.map((tile) => (
              <div key={tile.label} className="rounded-xl border border-border bg-surface p-4">
                <p className="text-xs text-muted-foreground">{tile.label}</p>
                <p className="mt-1 text-2xl tabular-nums">{showNumber(tile.value)}</p>
                {tile.hint ? <p className="mt-1 text-xs leading-5 text-subtle">{tile.hint}</p> : null}
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="grid grid-cols-1 gap-3">
        <h2 className="text-lg">Open operator work</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-muted-foreground">Managed requests open</p>
            <p className="mt-1 text-2xl tabular-nums">{showNumber(stats.openRequests)}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-muted-foreground">Active campaigns</p>
            <p className="mt-1 text-2xl tabular-nums">{showNumber(stats.campaignsLive)}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-muted-foreground">Creators with contact details</p>
            <p className="mt-1 text-2xl tabular-nums">{showNumber(stats.creatorsWithEmail)}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-muted-foreground">Deliverable outcomes recorded</p>
            <p className="mt-1 text-2xl tabular-nums">{showNumber(stats.performanceRows)}</p>
          </div>
        </div>
      </section>

      <Panel tone="sunken">
        <h2 className="text-lg">Not measured yet</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          These figures belong on this page eventually. They show {NO_VALUE} until the systems that produce them
          exist, rather than a placeholder number.
        </p>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {NOT_MEASURED.map((item) => (
            <div key={item.label} className="flex items-baseline justify-between gap-4 rounded-xl border border-border bg-surface p-3.5">
              <div>
                <dt className="text-[0.8125rem] font-medium">{item.label}</dt>
                <dd className="mt-1 text-xs leading-5 text-muted-foreground">{item.why}</dd>
              </div>
              <span className="num shrink-0 text-lg text-subtle">{NO_VALUE}</span>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  )
}
