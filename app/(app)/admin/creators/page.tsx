import { adminCreators } from "@/lib/db/queries"
import { formatFollowers } from "@/lib/format"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Admin creators" }

export default async function AdminCreatorsPage() {
  const creators = await adminCreators()
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">Creators</h1>
        <div className="flex gap-2">
          <Button nativeButton={false} variant="outline" className="h-10" render={<a href="/admin/creators/import" />}>Import CSV</Button>
          <Button nativeButton={false} className="h-10" render={<a href="/admin/creators/new" />}>Add creator</Button>
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-border text-muted-foreground">
            <tr><th className="p-3">Name</th><th className="p-3">Niche</th><th className="p-3">Country</th><th className="p-3">Followers</th><th className="p-3">Status</th></tr>
          </thead>
          <tbody>
            {creators.map((creator) => (
              <tr key={creator.id} className="border-b border-border">
                <td className="p-3"><a className="underline" href={`/admin/creators/${creator.id}`}>{creator.name}</a>{creator.isDemo ? <span className="ml-2 text-xs text-muted-foreground">Demo</span> : null}</td>
                <td className="p-3">{creator.niche}</td>
                <td className="p-3">{creator.country}</td>
                <td className="p-3">{formatFollowers(creator.metrics.followers)}</td>
                <td className="p-3">{creator.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
