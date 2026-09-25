import { redirect } from "next/navigation"
import { homePath, requireAdmin, requireUser } from "@/lib/auth"
import { AdminNav } from "@/components/camilot/admin-nav"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin()
  if (!admin) {
    const user = await requireUser()
    redirect(homePath(user))
  }
  return (
    <div className="grid grid-cols-1 gap-8">
      <AdminNav />
      {children}
    </div>
  )
}
