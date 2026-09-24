import { requireUser } from "@/lib/auth"
import { APP_PROMISE, goalLabel } from "@/lib/domain/constants"
import { dashboardData } from "@/lib/db/queries"
import { formatDate, formatMoney } from "@/lib/format"
import { EmptyState, Notice } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"

const STATUS: Record<string, string> = {
  draft: "Draft",
  strategy_ready: "Strategy ready",
  creator_sourcing: "Creator sourcing",
  recommendations_ready: "Recommendations ready",
  active: "Active",
}

export default async function DashboardPage() {
  const user = await requireUser()
  const data = await dashboardData(user.id)
  const active = data.campaigns.filter((campaign) => campaign.status === "active" || campaign.status === "recommendations_ready" || campaign.status === "creator_sourcing")
  const drafts = data.campaigns.filter((campaign) => campaign.status === "draft" || campaign.status === "strategy_ready")

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Good to see you, {user.name.split(" ")[0]}</p>
          <h1 className="text-4xl md:text-5xl">Campaigns</h1>
          <p className="mt-2 text-sm text-muted-foreground">{APP_PROMISE}</p>
        </div>
        <Button nativeButton={false} className="h-10 px-4" render={<a href={data.brand ? "/campaigns/new" : "/onboarding"} />}>
          Create campaign
        </Button>
      </div>
      {!data.brand ? (
        <Notice tone="warning" title="Brand profile still open">
          Add the product before the first campaign. <a className="underline" href="/onboarding">Finish onboarding</a>
        </Notice>
      ) : null}
      <section className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Credits left</p>
          <p className="mt-2 font-heading text-4xl">{data.credits?.balance ?? 0}</p>
          <p className="text-sm text-muted-foreground">Resets {data.credits ? formatDate(data.credits.cycleEnd) : "—"}</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Active workflows</p>
          <p className="mt-2 font-heading text-4xl">{data.activeCreatorCount}</p>
          <p className="text-sm text-muted-foreground">Creators you have activated</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Specialist requests</p>
          <p className="mt-2 font-heading text-4xl">{data.requests.length}</p>
          <p className="text-sm text-muted-foreground">{data.requests[0] ? `Latest: ${data.requests[0].status}` : "None yet"}</p>
        </article>
      </section>
      {data.campaigns.length === 0 ? (
        <EmptyState
          title="No campaigns yet"
          body="Start with the product, the goal, and the budget. Camilot writes the influencer plan before you look at a single creator."
          action={<Button nativeButton={false} className="h-10" render={<a href={data.brand ? "/campaigns/new" : "/onboarding"} />}>Create campaign</Button>}
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-2">
          <section className="grid gap-3">
            <h2 className="text-2xl">In motion</h2>
            {active.length === 0 ? <p className="text-sm text-muted-foreground">Nothing is live yet. Drafts are on the right.</p> : null}
            {active.map((campaign) => (
              <a key={campaign.id} href={`/campaigns/${campaign.id}`} className="rounded-2xl border border-border bg-card p-4 hover:bg-muted">
                <p className="text-xs text-muted-foreground">{STATUS[campaign.status]}</p>
                <p className="mt-1 text-lg">{campaign.name}</p>
                <p className="text-sm text-muted-foreground">{goalLabel(campaign.primaryGoal)} · {formatMoney(campaign.budget, campaign.currency)}</p>
              </a>
            ))}
          </section>
          <section className="grid gap-3">
            <h2 className="text-2xl">Drafts and plans</h2>
            {drafts.length === 0 ? <p className="text-sm text-muted-foreground">No drafts.</p> : null}
            {drafts.map((campaign) => (
              <a key={campaign.id} href={campaign.strategy ? `/campaigns/${campaign.id}/strategy` : `/campaigns/${campaign.id}/setup`} className="rounded-2xl border border-border bg-card p-4 hover:bg-muted">
                <p className="text-xs text-muted-foreground">{STATUS[campaign.status]} · updated {formatDate(campaign.updatedAt)}</p>
                <p className="mt-1 text-lg">{campaign.name}</p>
              </a>
            ))}
            {data.campaigns.filter((campaign) => campaign.strategy).slice(0, 3).map((campaign) => (
              <a key={`${campaign.id}-strategy`} href={`/campaigns/${campaign.id}/strategy`} className="text-sm underline">
                Strategy: {campaign.name}
              </a>
            ))}
          </section>
        </div>
      )}
    </div>
  )
}
