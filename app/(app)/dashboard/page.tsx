import { redirect } from "next/navigation"
import { homePath, requireUser } from "@/lib/auth"

export const metadata = { title: "Dashboard" }

export default async function DashboardRedirectPage() {
  const user = await requireUser()
  redirect(homePath(user))
}
