import Link from "next/link"
import { adminOverview } from "@/lib/db/queries"

export const metadata = { title: "Admin" }

export default async function AdminHome() {
  const data = await adminOverview()
  return (
    <div className="grid gap-4">
      <h1 className="text-4xl">Operator desk</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Users", data.users, "/admin/users"],
          ["Campaigns", data.campaigns, "/admin/campaigns"],
          ["Awaiting sourcing", data.sourcing, "/admin/campaigns"],
          ["Open requests", data.requests, "/admin/requests"],
        ].map(([label, value, href]) => (
          <Link key={String(label)} href={String(href)} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-2 font-heading text-4xl">{value}</p>
          </Link>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{data.creators} active creator records, including fictional demo profiles.</p>
    </div>
  )
}
