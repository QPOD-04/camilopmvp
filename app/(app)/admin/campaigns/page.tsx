import { adminCampaigns } from "@/lib/db/queries"
import { formatMoney } from "@/lib/format"
import { PageHeader } from "@/components/camilot/bits"
import { statusLabel, statusVariant } from "@/components/camilot/campaign-meta"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Admin campaigns" }

export default async function AdminCampaignsPage() {
  const rows = await adminCampaigns()
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Operations"
        title="Campaigns"
        description={`${rows.length} campaign${rows.length === 1 ? "" : "s"} across every account.`}
      />
      <Table className="min-w-[720px]">
        <TableHeader>
          <TableRow>
            <TableHead>Campaign</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Budget</TableHead>
            <TableHead>Creators</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.campaign.id}>
              <TableCell>
                <a className="font-medium hover:underline" href={`/admin/campaigns/${row.campaign.id}`}>
                  {row.campaign.name}
                </a>
              </TableCell>
              <TableCell>
                {row.user?.name}
                <span className="block text-xs text-muted-foreground">{row.user?.email}</span>
              </TableCell>
              <TableCell>
                <Badge variant={statusVariant(row.campaign.status)}>{statusLabel(row.campaign.status)}</Badge>
              </TableCell>
              <TableCell className="num">
                {row.campaign.budget ? formatMoney(row.campaign.budget, row.campaign.currency) : "—"}
              </TableCell>
              <TableCell className="num">{row.creators}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
