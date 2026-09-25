import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { homePath, requireUser } from "@/lib/auth"
import { FREE_MONTHLY_CREDITS } from "@/lib/domain/constants"
import { creditAccount } from "@/lib/db/queries"
import { AppShell } from "@/components/camilot/shell"

export const dynamic = "force-dynamic"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const headerStore = await headers()
  const userId = headerStore.get("x-cadence-user")
  const pathname = headerStore.get("x-pathname") ?? ""
  const [user, account] = await Promise.all([requireUser(), userId ? creditAccount(userId) : Promise.resolve(null)])
  if (user.role === "creator") redirect(homePath(user))
  if (user.role === "brand" && !user.onboardingComplete && !pathname.startsWith("/onboarding") && !pathname.startsWith("/settings")) {
    redirect("/brand/onboarding")
  }
  return (
    <AppShell
      user={user}
      balance={account?.balance ?? 0}
      allowance={account?.allowance ?? FREE_MONTHLY_CREDITS}
      cycleEnd={account?.cycleEnd ?? new Date().toISOString()}
    >
      {children}
    </AppShell>
  )
}
