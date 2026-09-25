import { requireAdmin } from "@/lib/auth"
import { adminCampaignLifecycle } from "@/lib/product/admin"
import { EmptyState, PageHeader, Section } from "@/components/camilot/bits"

export const metadata = { title: "Affiliate" }

export default async function AdminAffiliatePage() {
  const admin = await requireAdmin()
  if (!admin) return null
  const data = await adminCampaignLifecycle()
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Revenue" title="Affiliate" description="Recorded conversions only." />
      {data.affiliate.length === 0 ? (
        <EmptyState title="No affiliate conversions yet." body="Conversions appear after a tracking event is stored." />
      ) : (
        <Section title="Recent conversions">
          <ul className="grid gap-2 text-sm">
            {data.affiliate.map((row) => (
              <li key={String(row.id)}>
                {String(row.kind)} · {String(row.commission)} · {String(row.created_at)}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  )
}
