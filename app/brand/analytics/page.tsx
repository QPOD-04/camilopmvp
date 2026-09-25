import { requireBrandReady } from "@/lib/auth"
import { listBrandCampaigns } from "@/lib/product/campaigns"
import { affiliateBrandStats } from "@/lib/product/affiliate"
import { productDb } from "@/lib/product/core"
import { EmptyState, PageHeader, Section } from "@/components/camilot/bits"

export const metadata = { title: "Brand analytics" }

export default async function BrandAnalyticsPage() {
  const user = await requireBrandReady()
  const [campaigns, affiliate] = await Promise.all([listBrandCampaigns(user.id), affiliateBrandStats(user.id)])
  const supabase = await productDb()
  const ids = campaigns.map((row) => row.id)
  const metrics = ids.length ? await supabase.from("campaign_metrics").select("*").in("campaign_id", ids) : { data: [] }
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Analytics" title="Analytics" description="Only recorded campaign metrics and affiliate events." />
      {(metrics.data ?? []).length === 0 && affiliate.totals.conversions === 0 ? (
        <EmptyState title="No performance data yet." body="Analytics will use real campaign results only." />
      ) : (
        <>
          <Section title="Campaign metrics">
            {(metrics.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No performance data yet.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {(metrics.data ?? []).map((row) => {
                  const item = row as Record<string, unknown>
                  return (
                    <li key={String(item.id)}>
                      {String(item.platform || "—")} · views {String(item.views ?? "—")} · clicks {String(item.clicks ?? "—")} · source{" "}
                      {String(item.source)}
                    </li>
                  )
                })}
              </ul>
            )}
          </Section>
          <Section title="Affiliate">
            <p className="text-sm">
              {affiliate.totals.clicks} clicks · {affiliate.totals.conversions} conversions
            </p>
          </Section>
        </>
      )}
    </div>
  )
}
