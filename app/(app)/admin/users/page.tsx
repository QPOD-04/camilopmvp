import { adminUsers } from "@/lib/db/queries"
import { formatDate } from "@/lib/format"
import { ExpireCreditsButton } from "@/components/camilot/admin-tools"

export const metadata = { title: "Admin users" }

export default async function AdminUsersPage() {
  const rows = await adminUsers()
  return (
    <div className="grid gap-4">
      <h1 className="text-4xl">Users</h1>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              <th className="p-3">User</th>
              <th className="p-3">Role</th>
              <th className="p-3">Credits</th>
              <th className="p-3">Campaigns</th>
              <th className="p-3">Requests</th>
              <th className="p-3">Cycle</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.user.id} className="border-b border-border">
                <td className="p-3">{row.user.name}<br /><span className="text-muted-foreground">{row.user.email}</span><br /><span className="text-muted-foreground">{row.user.companyName}</span></td>
                <td className="p-3">{row.user.role}</td>
                <td className="p-3">{row.credits?.balance ?? "—"} / {row.credits?.allowance ?? "—"}</td>
                <td className="p-3">{row.campaigns}</td>
                <td className="p-3">{row.requests}</td>
                <td className="p-3">
                  {row.credits ? formatDate(row.credits.cycleEnd) : "—"}
                  <div className="mt-2"><ExpireCreditsButton userId={row.user.id} /></div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted-foreground">Expire cycle ends the current allowance immediately. Unused credits are removed, then the plan allowance is granted again. Nothing rolls over.</p>
    </div>
  )
}
