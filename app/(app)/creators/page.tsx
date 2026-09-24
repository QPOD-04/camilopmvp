import { requireUser } from "@/lib/auth"
import { creditAccount, creatorDirectory } from "@/lib/db/queries"
import { PageHeader } from "@/components/camilot/bits"
import { CreatorBrowser } from "@/components/camilot/creator-browser"

export const metadata = { title: "Creators" }

export default async function CreatorsPage() {
  const user = await requireUser()
  const [directory, account] = await Promise.all([creatorDirectory(user.id), creditAccount(user.id)])
  const saved = new Set(directory.savedIds)
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Creator database"
        title="Every creator Camilot can reach"
        description="Every profile in this environment is a fictional demo record. Browsing, search, and profile views do not use credits."
      />
      <CreatorBrowser
        campaign={null}
        balance={account?.balance ?? 0}
        sourcing={false}
        rows={directory.creators.map((creator) => ({
          creator,
          fit: null,
          relationship: null,
          saved: saved.has(creator.id),
          published: true,
        }))}
      />
    </div>
  )
}
