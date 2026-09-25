import { requireCreatorReady } from "@/lib/auth"
import { affiliateCreatorStats } from "@/lib/product/affiliate"
import { EmptyState, PageHeader, Section } from "@/components/camilot/bits"

export const metadata = { title: "Affiliate" }

export default async function CreatorAffiliatePage() {
  const user = await requireCreatorReady()
  const stats = await affiliateCreatorStats(user.id)
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Affiliate" title="Your affiliate links" description="Only your clicks, conversions, and earnings." />
      {stats.links.length === 0 ? (
        <EmptyState title="No affiliate conversions yet." body="Links appear after a brand activates you on an affiliate campaign." />
      ) : (
        <>
          <Section title="Summary">
            <p className="text-sm">
              {stats.clicks} clicks · {stats.conversions} conversions · earnings {stats.earnings}
              {stats.rate != null ? ` · conversion rate ${(stats.rate * 100).toFixed(1)}%` : ""}
            </p>
          </Section>
          <Section title="Links">
            <ul className="grid gap-2 text-sm">
              {stats.links.map((row) => (
                <li key={String(row.id)} className="font-mono">
                  /r/{String(row.code)}
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
    </div>
  )
}
