import { requireUser } from "@/lib/auth"
import { creditSummary, creatorDirectory } from "@/lib/db/queries"
import { CreatorBrowser } from "@/components/cadence/creator-browser"

export const metadata = { title: "Creators" }

export default async function CreatorsPage() {
  const user = await requireUser()
  const [directory, credits] = await Promise.all([creatorDirectory(user.id), creditSummary(user.id)])
  const saved = new Set(directory.savedIds)
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-4xl">Creator database</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Every profile in this environment is a fictional demo record. Browsing, search, and profile views do not use credits.
        </p>
      </div>
      <CreatorBrowser
        campaign={null}
        balance={credits.account?.balance ?? 0}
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
