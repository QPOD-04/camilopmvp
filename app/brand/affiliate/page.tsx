import { requireBrandReady } from "@/lib/auth"
import { affiliateBrandStats } from "@/lib/product/affiliate"
import { recordConversionAction } from "@/lib/actions/product"
import { EmptyState, PageHeader, Section } from "@/components/camilot/bits"
import { ActionForm } from "@/components/camilot/product/forms"
import { Input } from "@/components/ui/input"

export const metadata = { title: "Affiliate" }

export default async function BrandAffiliatePage() {
  const user = await requireBrandReady()
  const stats = await affiliateBrandStats(user.id)
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Affiliate"
        title="Affiliate"
        description="Clicks and conversions are recorded events. Nothing is estimated."
      />
      <Section title="Totals">
        {stats.totals.clicks || stats.totals.conversions ? (
          <p className="text-sm">
            {stats.totals.clicks} clicks · {stats.totals.conversions} conversions · revenue {stats.totals.revenue} ·
            payout {stats.totals.payout}
          </p>
        ) : (
          <EmptyState title="No affiliate conversions yet." body="Tracking links are created when you activate a creator on an affiliate campaign." />
        )}
      </Section>
      <Section title="Creator breakdown">
        {stats.creators.length === 0 ? (
          <p className="text-sm text-muted-foreground">No enrolled creators yet.</p>
        ) : (
          <ul className="grid gap-2">
            {stats.creators.map((row) => (
              <li key={row.id} className="flex justify-between gap-3 border-b border-border py-3 text-sm">
                <span>{row.name}</span>
                <span>
                  {row.clicks} clicks · {row.conversions} conversions · {row.payout}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Record a conversion">
        <p className="text-sm text-muted-foreground">
          Use this when a registration, install, or sale is confirmed. Duplicate idempotency keys are ignored.
        </p>
        <ActionForm label="Record conversion" action={(form) => recordConversionAction(form)}>
          <Input name="code" placeholder="Tracking code" required />
          <select name="kind" className="h-10 rounded-lg border border-border bg-surface px-3 text-sm">
            <option value="registration">Registration</option>
            <option value="install">Install</option>
            <option value="sale">Sale</option>
          </select>
          <Input name="revenue" placeholder="Revenue (for CPS)" />
          <Input name="idempotencyKey" placeholder="Idempotency key" required />
        </ActionForm>
      </Section>
    </div>
  )
}
