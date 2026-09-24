import { requireAdmin } from "@/lib/auth"
import { AdminNav } from "@/components/camilot/admin-nav"
import { Eyebrow } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin()
  if (!admin) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-8">
        <Eyebrow>Restricted</Eyebrow>
        <h1 className="mt-2.5 text-2xl sm:text-[1.75rem]">Admin only</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          This workspace is for Camilot operators. Brand accounts cannot open it.
        </p>
        <Button nativeButton={false} variant="outline" className="mt-7" render={<a href="/dashboard" />}>
          Back to dashboard
        </Button>
      </div>
    )
  }
  return (
    <div className="grid grid-cols-1 gap-8">
      <AdminNav />
      {children}
    </div>
  )
}
