import { requireAdmin } from "@/lib/auth"
import { adminCampaignLifecycle } from "@/lib/product/admin"
import { lifecycleLabel } from "@/lib/product/states"
import { EmptyState, PageHeader, Section } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Campaigns" }

export default async function AdminCampaignsPage() {
  const admin = await requireAdmin()
  if (!admin) return null
  const data = await adminCampaignLifecycle()

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Operations"
        title="Campaigns"
        description={`${data.campaigns.length} recent campaign${data.campaigns.length === 1 ? "" : "s"} across every account.`}
      />
      {data.campaigns.length ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <Table className="min-w-[860px]">
            <TableHeader>
              <TableRow>
                <TableHead>Campaign</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Lifecycle</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.campaigns.map((row) => (
                <TableRow key={String(row.id)}>
                  <TableCell>
                    <a className="font-medium underline" href={`/admin/campaigns/${row.id}`}>
                      {String(row.name)}
                    </a>
                  </TableCell>
                  <TableCell>{String(row.product_type)}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{lifecycleLabel(String(row.lifecycle))}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{String(row.updated_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState title="No campaigns yet" body="Campaigns appear here as soon as a brand account creates one." />
      )}
      <Section title="Applications">{data.applications.length ? `${data.applications.length} recent` : "No creator applications yet."}</Section>
      <Section title="Submissions">{data.submissions.length ? `${data.submissions.length} recent` : "No content submissions yet."}</Section>
      <Section title="Publications">{data.publications.length ? `${data.publications.length} recent` : "No publications yet."}</Section>
    </div>
  )
}
