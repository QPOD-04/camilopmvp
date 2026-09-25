import { ArrowDownIcon, ArrowUpIcon } from "lucide-react"
import { cn } from "cn"
import { requireAdmin } from "@/lib/auth"
import {
  creatorDatabase,
  creatorFacets,
  creatorNetworkSize,
  type AdminCreatorRow,
} from "@/lib/db/admin-creators"
import { DEFAULT_DESCENDING, type CreatorQuery, type CreatorSort } from "@/lib/creators/query"
import { NO_VALUE, showCount, showDate, showDays, showList, showMoney, showPercent, showText } from "@/lib/admin/display"
import { PageHeader, EmptyState } from "@/components/camilot/bits"
import { CreatorFilterBar } from "@/components/camilot/admin/creator-filters"
import { CreatorActions } from "@/components/camilot/admin/creator-actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Creator Database" }

const PLATFORM_LABEL: Record<string, string> = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" }

const VERIFICATION_TONE: Record<string, "success" | "warning" | "secondary" | "destructive"> = {
  verified: "success",
  pending: "warning",
  unverified: "secondary",
  rejected: "destructive",
}

function numberParam(value: string | undefined): number | null {
  if (!value) return null
  const parsed = Number(value.replace(/[,\s]/g, ""))
  return Number.isFinite(parsed) ? parsed : null
}

/** "1" and "0" are both meaningful for a tri-state filter; absent means no constraint. */
function boolParam(value: string | undefined): boolean | undefined {
  if (value === "1") return true
  if (value === "0") return false
  return undefined
}

/** Availability chips are on/off, not tri-state: absent simply means the chip is off. */
function chipParam(value: string | undefined): boolean {
  return value === "1"
}

type SortState = {
  params: Record<string, string | string[] | undefined>
  sort: CreatorSort
  direction: "asc" | "desc"
}

/**
 * A sortable column header.
 *
 * Sorting is a navigation, so it survives a reload and is linkable. The rest of the query
 * string is carried forward, which is what stops a sort from silently clearing the filters.
 */
function SortHead({
  column,
  label,
  align = "left",
  sorting,
}: {
  column: CreatorSort
  label: string
  align?: "left" | "right"
  sorting: SortState
}) {
  const next = new URLSearchParams()
  for (const [key, value] of Object.entries(sorting.params)) {
    const single = Array.isArray(value) ? value[0] : value
    if (single && key !== "sort" && key !== "dir" && key !== "page") next.set(key, single)
  }
  next.set("sort", column)
  // Clicking the active column flips the direction; a new column starts in whichever direction
  // reads naturally for it.
  const active = sorting.sort === column
  next.set(
    "dir",
    active
      ? sorting.direction === "asc"
        ? "desc"
        : "asc"
      : DEFAULT_DESCENDING.includes(column)
        ? "desc"
        : "asc"
  )

  return (
    <TableHead className={align === "right" ? "text-right" : undefined}>
      <a
        href={`/admin/creators?${next.toString()}`}
        className={cn(
          "inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground",
          active ? "text-foreground" : "text-muted-foreground"
        )}
        aria-label={`Sort by ${label}`}
      >
        {label}
        {active ? (
          sorting.direction === "asc" ? (
            <ArrowUpIcon className="size-3" />
          ) : (
            <ArrowDownIcon className="size-3" />
          )
        ) : null}
      </a>
    </TableHead>
  )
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

  const query: CreatorQuery = {
    search: one("q"),
    status: one("status"),
    verification: one("verification"),
    creatorType: one("type"),
    primaryCategory: one("category"),
    secondaryCategory: one("secondary"),
    niche: one("niche"),
    contentType: one("contentType"),
    audienceGender: one("gender"),
    ageGroup: one("age"),
    audienceCountry: one("audienceCountry"),
    audienceCity: one("audienceCity"),
    audienceInterest: one("interest"),
    country: one("country"),
    state: one("state"),
    city: one("city"),
    language: one("language"),
    platform: one("platform"),
    followersMin: numberParam(one("followersMin")),
    followersMax: numberParam(one("followersMax")),
    subscribersMin: numberParam(one("subscribersMin")),
    subscribersMax: numberParam(one("subscribersMax")),
    engagementMin: numberParam(one("engagementMin")),
    engagementMax: numberParam(one("engagementMax")),
    viewsMin: numberParam(one("viewsMin")),
    viewsMax: numberParam(one("viewsMax")),
    rateMin: numberParam(one("rateMin")),
    rateMax: numberParam(one("rateMax")),
    turnaroundMax: numberParam(one("turnaroundMax")),
    brandDeals: chipParam(one("brandDeals")),
    affiliate: chipParam(one("affiliate")),
    clipping: chipParam(one("clipping")),
    blacklisted: boolParam(one("blacklisted")),
    sort: one("sort") as CreatorSort | undefined,
    direction: one("dir") === "asc" ? "asc" : one("dir") === "desc" ? "desc" : undefined,
    page: numberParam(one("page")) ?? 1,
    pageSize: numberParam(one("perPage")) ?? undefined,
  }

  const [result, facets, networkSize] = await Promise.all([
    creatorDatabase(query),
    creatorFacets(),
    creatorNetworkSize(),
  ])
  const { rows, total, page, pageCount, pageSize, sort, direction } = result
  const sorting = { params, sort, direction }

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

      <CreatorFilterBar
        facets={facets}
        matched={total}
        total={networkSize}
        page={page}
        pageCount={pageCount}
        pageSize={pageSize}
        sort={sort}
        direction={direction}
      />

      {rows.length ? (
        <Table className="min-w-[1720px]">
          <TableHeader>
            <TableRow>
              <SortHead column="name" label="Creator" sorting={sorting} />
              <SortHead column="creator_code" label="Creator Code" sorting={sorting} />
              <TableHead>Platforms</TableHead>
              <TableHead>Category</TableHead>
              <SortHead column="followers" label="Followers" align="right" sorting={sorting} />
              <SortHead column="subscribers" label="Subscribers" align="right" sorting={sorting} />
              <SortHead column="engagement" label="Engagement" align="right" sorting={sorting} />
              <SortHead column="views" label="Avg Views" align="right" sorting={sorting} />
              <TableHead>Location</TableHead>
              <SortHead column="turnaround" label="TAT" sorting={sorting} />
              <SortHead column="rate" label="Reel rate" align="right" sorting={sorting} />
              <TableHead>Status</TableHead>
              <TableHead>Verification</TableHead>
              <TableHead>Availability</TableHead>
              <SortHead column="added" label="Added" sorting={sorting} />
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <CreatorTableRow key={row.id} row={row} />
            ))}
          </TableBody>
        </Table>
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

function CreatorTableRow({ row }: { row: AdminCreatorRow }) {
  const href = `/admin/creators/${row.creatorCode || row.id}`
  const availability = [
    row.availableForBrandDeals ? "Brand" : null,
    row.availableForAffiliate ? "Affiliate" : null,
    row.availableForClipping ? "Clipping" : null,
  ].filter(Boolean) as string[]
  // Availability is tri-state per channel. Nothing recorded is not the same as declined, so an
  // untouched creator shows the unavailable marker rather than "None".
  const availabilityKnown =
    row.availableForBrandDeals != null || row.availableForAffiliate != null || row.availableForClipping != null

  return (
    <TableRow>
      <TableCell className="max-w-[240px]">
        <a className="font-medium hover:underline" href={href}>
          {showText(row.name)}
        </a>
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
          {row.isDemo ? <Badge variant="outline">Demo</Badge> : null}
          {row.blacklisted ? <Badge variant="destructive">Blacklisted</Badge> : null}
        </span>
      </TableCell>
      <TableCell className="num whitespace-nowrap">{showText(row.creatorCode)}</TableCell>
      <TableCell className="whitespace-nowrap">
        {row.platforms.length
          ? row.platforms.map((entry) => PLATFORM_LABEL[entry.platform] ?? entry.platform).join(" · ")
          : NO_VALUE}
      </TableCell>
      <TableCell className="max-w-[180px]">{showText(row.primaryCategory)}</TableCell>
      <TableCell className="num text-right">{showCount(row.followers)}</TableCell>
      <TableCell className="num text-right">{showCount(row.subscribers)}</TableCell>
      <TableCell className="num text-right">{showPercent(row.engagementRate)}</TableCell>
      <TableCell className="num text-right">{showCount(row.averageViews)}</TableCell>
      <TableCell className="max-w-[170px]">{showList([row.city, row.country].filter(Boolean), ", ")}</TableCell>
      <TableCell className="whitespace-nowrap">{showDays(row.turnaroundDays)}</TableCell>
      <TableCell className="num whitespace-nowrap text-right">{showMoney(row.reelRate, row.rateCurrency)}</TableCell>
      <TableCell>
        <Badge variant={row.status === "active" ? "success" : "secondary"}>{showText(row.status)}</Badge>
      </TableCell>
      <TableCell>
        <Badge variant={VERIFICATION_TONE[row.verificationStatus] ?? "secondary"}>
          {showText(row.verificationStatus)}
        </Badge>
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {availabilityKnown ? (availability.length ? availability.join(" · ") : "Not available") : NO_VALUE}
      </TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">{showDate(row.createdAt)}</TableCell>
      <TableCell className="text-right">
        <CreatorActions
          profileHref={href}
          creator={{
            id: row.id,
            name: row.name,
            creatorCode: row.creatorCode,
            status: row.status,
            verificationStatus: row.verificationStatus,
            blacklisted: row.blacklisted,
          }}
        />
      </TableCell>
    </TableRow>
  )
}
