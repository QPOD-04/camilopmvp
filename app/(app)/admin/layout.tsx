import Link from "next/link"
import { requireAdmin } from "@/lib/auth"

const LINKS = [
  ["Overview", "/admin"],
  ["Campaigns", "/admin/campaigns"],
  ["Creators", "/admin/creators"],
  ["Users", "/admin/users"],
  ["Requests", "/admin/requests"],
]

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin()
  if (!admin) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-border bg-card p-8">
        <h1 className="text-4xl">Admin only</h1>
        <p className="mt-3 text-sm text-muted-foreground">This workspace is for Cadence operators. Brand accounts cannot open it.</p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm underline">Back to dashboard</Link>
      </div>
    )
  }
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap gap-2">
        {LINKS.map(([label, href]) => (
          <Link key={href} href={href} className="rounded-full border border-border bg-card px-3 py-1.5 text-sm">{label}</Link>
        ))}
      </div>
      {children}
    </div>
  )
}
