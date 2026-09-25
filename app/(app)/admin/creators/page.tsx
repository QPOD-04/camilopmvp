import { requireAdmin } from "@/lib/auth"
import { creatorDatabase, type CreatorFilters } from "@/lib/db/admin-creators"
import { NO_VALUE, showCount, showDate, showList, showMoney, showPercent, showText, showDays } from "@/lib/admin/display"
import { PageHeader, EmptyState } from "@/components/camilot/bits"
import { CreatorFilterBar } from "@/components/camilot/admin/creator-filters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Creator Database" }

const PLATFORM_LABEL: Record<string, string> = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" }

function numberParam(value: string | undefined): number | null {
  if (!value) return null
  const parsed = Number(value.replace(/[,\s]/g, ""))
  return Number.isFinite(parsed) ? parsed : null
}

export default async function CreatorDatabasePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const admin = await requireAdmin()
  if (!admin) return null

  const params = await searchParams
  const one = (key: string) => {
    const value = params[key]
    return Array.isArray(value) ? value[0] : value
  }

  const filters: CreatorFilters = {
    search: one("q"),
    status: one("status"),
    creatorType: one("type"),
    primaryCategory: one("category"),
    secondaryCategory: one("secondary"),
    audienceGender: one("gender"),
    ageGroup: one("age"),
    country: one("country"),
    state: one("state"),
    city: one("city"),
    language: one("language"),
    platform: one("platform"),
    followersMin: numberParam(one("followersMin")),
    followersMax: numberParam(one("followersMax")),
    engagementMin: numberParam(one("engagementMin")),
    viewsMin: numberParam(one("viewsMin")),
    rateMin: numberParam(one("rateMin")),
    rateMax: numberParam(one("rateMax")),
    turnaroundMax: numberParam(one("turnaroundMax")),
    brandDeals: one("brandDeals") === "1",
    affiliate: one("affiliate") === "1",
    clipping: one("clipping") === "1",
  }

  const { rows, total, facets } = await creatorDatabase(filters)

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Creators"
        title="Creator Database"
        description="Manage Camilot's creator network and campaign-ready creator data."
        actions={
          <>
            <Button nativeButton={false} variant="outline" render={<a href="/api/admin/creators/template" />}>
              Download CSV Template
            </Button>
            <Button nativeButton={false} render={<a href="/admin/creators/import" />}>
              Import Creators
            </Button>
          </>
        }
      />

      <CreatorFilterBar facets={facets} matched={rows.length} total={total} />

      {rows.length ? (
        <div className="overflow-x-auto">
          <Table className="min-w-[1180px]">
            <TableHeader>
              <TableRow>
                <TableHead>Creator</TableHead>
                <TableHead>Creator Code</TableHead>
                <TableHead>Social Platforms</TableHead>
                <TableHead className="text-right">Followers</TableHead>
                <TableHead>Primary Category</TableHead>
                <TableHead className="text-right">Engagement</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>TAT</TableHead>
                <TableHead>Rates</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <a className="font-medium hover:underline" href={`/admin/creators/${row.creatorCode || row.id}`}>
                      {showText(row.name)}
                    </a>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      {row.isDemo ? <Badge variant="outline">Demo</Badge> : null}
                      {row.blacklisted ? <Badge variant="destructive">Blacklisted</Badge> : null}
                    </span>
                  </TableCell>
                  <TableCell className="num whitespace-nowrap">{showText(row.creatorCode)}</TableCell>
                  <TableCell>
                    {row.platforms.length
                      ? row.platforms.map((entry) => PLATFORM_LABEL[entry.platform] ?? entry.platform).join(" · ")
                      : NO_VALUE}
                  </TableCell>
                  <TableCell className="num text-right">{showCount(row.followers)}</TableCell>
                  <TableCell>{showText(row.primaryCategory)}</TableCell>
                  <TableCell className="num text-right">{showPercent(row.engagementRate)}</TableCell>
                  <TableCell>{showList([row.city, row.country].filter(Boolean), ", ")}</TableCell>
                  <TableCell className="whitespace-nowrap">{showDays(row.turnaroundDays)}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {row.reelRate == null ? NO_VALUE : `${showMoney(row.reelRate, row.rateCurrency)} Reel`}
                  </TableCell>
                  <TableCell>
                    <Badge variant={row.status === "active" ? "success" : "secondary"}>{showText(row.status)}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{showDate(row.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title={total ? "No creators match these filters" : "The creator database is empty"}
          body={
            total
              ? "Widen or clear the filters to see more of the network."
              : "Import a CSV to build the creator network. A name and one social channel is enough to start."
          }
          action={
            <Button nativeButton={false} render={<a href="/admin/creators/import" />}>
              Import Creators
            </Button>
          }
        />
      )}
    </div>
  )
}
