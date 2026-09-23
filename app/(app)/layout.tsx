import { requireUser } from "@/lib/auth"
import { creditSummary } from "@/lib/db/queries"
import { AppShell } from "@/components/cadence/shell"

export const dynamic = "force-dynamic"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  const credits = await creditSummary(user.id)
  return (
    <AppShell
      user={user}
      balance={credits.account?.balance ?? 0}
      cycleEnd={credits.account?.cycleEnd ?? new Date().toISOString()}
    >
      {children}
    </AppShell>
  )
}
