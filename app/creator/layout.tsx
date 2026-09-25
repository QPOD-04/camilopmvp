import { requireCreator } from "@/lib/auth"
import { CreatorShell } from "@/components/camilot/creator/shell"

export const dynamic = "force-dynamic"

export default async function CreatorLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCreator()
  return <CreatorShell user={user}>{children}</CreatorShell>
}
