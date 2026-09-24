import { headers } from "next/headers"
import { requireUser } from "@/lib/auth"
import { FREE_MONTHLY_CREDITS } from "@/lib/domain/constants"
import { creditAccount } from "@/lib/db/queries"
import { AppShell } from "@/components/camilot/shell"

export const dynamic = "force-dynamic"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const userId = (await headers()).get("x-cadence-user")
  const [user, account] = await Promise.all([requireUser(), userId ? creditAccount(userId) : Promise.resolve(null)])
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
