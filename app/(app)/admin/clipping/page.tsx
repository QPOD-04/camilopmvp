import { requireAdmin } from "@/lib/auth"
import { adminCampaignLifecycle } from "@/lib/product/admin"
import { EmptyState, PageHeader, Section } from "@/components/camilot/bits"

export const metadata = { title: "Clipping" }

export default async function AdminClippingPage() {
  const admin = await requireAdmin()
  if (!admin) return null
  const data = await adminCampaignLifecycle()
  return (
    <div className="grid gap-8">
      <PageHeader eyebrow="Distribution" title="Clipping" description="Jobs that exist in the database." />
      {data.clipping.length === 0 ? (
        <EmptyState title="No clipping jobs yet." body="Jobs appear when a brand creates one." />
      ) : (
        <Section title="Jobs">
          <ul className="grid gap-2 text-sm">
            {data.clipping.map((row) => (
              <li key={String(row.id)}>
                {String(row.title)} · {String(row.status)}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  )
}
