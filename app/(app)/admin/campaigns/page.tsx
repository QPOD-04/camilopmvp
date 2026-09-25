import { requireAdmin } from "@/lib/auth"
import { adminCampaigns } from "@/lib/db/queries"
import { NO_VALUE, showDate, showMoney, showNumber, showText } from "@/lib/admin/display"
import { EmptyState, PageHeader } from "@/components/camilot/bits"
import { ModuleFoundation } from "@/components/camilot/admin/module-foundation"
import { statusLabel, statusVariant } from "@/components/camilot/campaign-meta"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Campaigns" }

const CAPABILITIES = [
  {
    name: "Campaign pipeline board",
    detail: "Campaigns grouped by stage so an operator can see what is waiting on Camilot.",
  },
  {
    name: "Deliverable tracking",
    detail: "Per-creator deliverables with due dates, submissions and approvals.",
    blockedOn: "a deliverables table",
  },
  {
    name: "Content review queue",
    detail: "Submitted content with brand approval state and revision history.",
    blockedOn: "content submission storage",
  },
  {
    name: "Campaign reporting",
    detail: "Spend, reach and conversions rolled up per campaign.",
    blockedOn: "creator_performance rows, which campaigns will write",
  },
]

export default async function AdminCampaignsPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  const rows = await adminCampaigns()

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Operations"
        title="Campaigns"
        description={`${rows.length} campaign${rows.length === 1 ? "" : "s"} across every account.`}
      />

      {rows.length ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <Table className="min-w-[860px]">
            <TableHeader>
              <TableRow>
                <TableHead>Campaign</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Budget</TableHead>
                <TableHead className="text-right">Creators</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.campaign.id}>
                  <TableCell>
                    <a
                      className="font-medium underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
                      href={`/admin/campaigns/${row.campaign.id}`}
                    >
                      {showText(row.campaign.name)}
                    </a>
                  </TableCell>
                  <TableCell>
                    {showText(row.user?.name)}
                    <span className="block text-xs text-muted-foreground">{showText(row.user?.email)}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(row.campaign.status)}>{statusLabel(row.campaign.status)}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.campaign.budget ? showMoney(row.campaign.budget, row.campaign.currency) : NO_VALUE}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{showNumber(row.creators)}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {showDate(row.campaign.updatedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title="No campaigns yet"
          body="Campaigns appear here as soon as a brand account creates one, whether self-serve or managed."
        />
      )}

      <ModuleFoundation
        summary="The campaign list and the sourcing workflow behind it are real. The execution side of this module is not built."
        capabilities={CAPABILITIES}
      />
    </div>
  )
}
