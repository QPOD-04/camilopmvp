import Link from "next/link"
import { adminCampaigns } from "@/lib/db/queries"
import { formatMoney } from "@/lib/format"

export const metadata = { title: "Admin campaigns" }

export default async function AdminCampaignsPage() {
  const rows = await adminCampaigns()
  return (
    <div className="grid gap-4">
      <h1 className="text-4xl">Campaigns</h1>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              <th className="p-3">Campaign</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Status</th>
              <th className="p-3">Budget</th>
              <th className="p-3">Creators</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.campaign.id} className="border-b border-border">
                <td className="p-3"><Link className="underline" href={`/admin/campaigns/${row.campaign.id}`}>{row.campaign.name}</Link></td>
                <td className="p-3">{row.user?.name}<br /><span className="text-muted-foreground">{row.user?.email}</span></td>
                <td className="p-3">{row.campaign.status.replaceAll("_", " ")}</td>
                <td className="p-3">{row.campaign.budget ? formatMoney(row.campaign.budget, row.campaign.currency) : "—"}</td>
                <td className="p-3">{row.creators}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
