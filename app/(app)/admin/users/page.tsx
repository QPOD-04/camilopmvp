import { adminUsers } from "@/lib/db/queries"
import { formatDate } from "@/lib/format"
import { PageHeader } from "@/components/camilot/bits"
import { ExpireCreditsButton } from "@/components/camilot/admin-tools"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Admin users" }

export default async function AdminUsersPage() {
  const rows = await adminUsers()
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Operations"
        title="Accounts"
        description={`${rows.length} account${rows.length === 1 ? "" : "s"} with credit cycles.`}
      />
      <Table className="min-w-[820px]">
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Onboarding</TableHead>
            <TableHead>Credits</TableHead>
            <TableHead>Campaigns</TableHead>
            <TableHead>Requests</TableHead>
            <TableHead>Cycle</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.user.id}>
              <TableCell>
                <span className="font-medium">{row.user.name}</span>
                <span className="block text-xs text-muted-foreground">{row.user.email}</span>
                <span className="block text-xs text-muted-foreground">{row.user.companyName}</span>
              </TableCell>
              <TableCell>
                <Badge variant={row.user.role === "admin" ? "brand" : "secondary"}>{row.user.role}</Badge>
              </TableCell>
              <TableCell>
                <span className="text-xs">{row.user.onboardingStatus.replaceAll("_", " ")}</span>
              </TableCell>
              <TableCell className="num">
                {row.credits?.balance ?? "—"} / {row.credits?.allowance ?? "—"}
              </TableCell>
              <TableCell className="num">{row.campaigns}</TableCell>
              <TableCell className="num">{row.requests}</TableCell>
              <TableCell>
                {row.credits ? formatDate(row.credits.cycleEnd) : "—"}
                <span className="mt-2 block">
                  <ExpireCreditsButton userId={row.user.id} />
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableCaption>
          Expire cycle ends the current allowance immediately. Unused credits are removed, then the plan
          allowance is granted again. Nothing rolls over.
        </TableCaption>
      </Table>
    </div>
  )
}
