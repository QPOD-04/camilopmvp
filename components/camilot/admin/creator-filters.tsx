"use client"

import { useMemo, useRef, useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { FilterIcon, SearchIcon, XIcon } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  CREATOR_SORTS,
  DEFAULT_DESCENDING,
  type CreatorFacets,
  type CreatorSort,
} from "@/lib/creators/query"

/**
 * Search and filters for the creator database.
 *
 * All state lives in the query string, so the server does the filtering, a filtered view is
 * linkable, and the back button behaves. The panel stays collapsed until asked for: the full
 * filter set is long, and most sessions start with a search rather than a filter.
 */

const PLATFORMS = [
  { value: "instagram", label: "Instagram" },
  { value: "youtube", label: "YouTube" },
  { value: "tiktok", label: "TikTok" },
]

const AGE_GROUPS = ["13-17", "18-24", "25-34", "35-44", "45+"]

const PAGE_SIZES = ["25", "50", "100"]

/** Every key the panel owns. Used to count active filters and to clear them. */
const FILTER_KEYS = [
  "status",
  "verification",
  "type",
  "category",
  "secondary",
  "niche",
  "contentType",
  "country",
  "state",
  "city",
  "language",
  "platform",
  "gender",
  "age",
  "audienceCountry",
  "audienceCity",
  "interest",
  "followersMin",
  "followersMax",
  "subscribersMin",
  "subscribersMax",
  "engagementMin",
  "engagementMax",
  "viewsMin",
  "viewsMax",
  "rateMin",
  "rateMax",
  "turnaroundMax",
  "brandDeals",
  "affiliate",
  "clipping",
  "blacklisted",
]

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-3">
      <span className="eyebrow">{title}</span>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
    </div>
  )
}

function SelectFilter({
  label,
  name,
  value,
  options,
  onChange,
  anyLabel = "Any",
}: {
  label: string
  name: string
  value: string
  options: string[] | { value: string; label: string }[]
  onChange: (name: string, value: string) => void
  anyLabel?: string
}) {
  const items = options.map((option) => (typeof option === "string" ? { value: option, label: option } : option))
  if (!items.length) return null
  return (
    <label className="grid grid-cols-1 gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <select className="field" value={value} onChange={(event) => onChange(name, event.target.value)}>
        <option value="">{anyLabel}</option>
        {items.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function NumberFilter({
  label,
  name,
  value,
  placeholder,
  onCommit,
}: {
  label: string
  name: string
  value: string
  placeholder?: string
  onCommit: (name: string, value: string) => void
}) {
  const [draft, setDraft] = useState(value)
  const [applied, setApplied] = useState(value)
  // The field is typed into locally but owned by the URL, so a value arriving from
  // elsewhere (Clear, back button) has to replace whatever is half-typed.
  if (value !== applied) {
    setApplied(value)
    setDraft(value)
  }
  return (
    <label className="grid grid-cols-1 gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Input
        inputMode="decimal"
        value={draft}
        placeholder={placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => onCommit(name, draft)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onCommit(name, draft)
        }}
      />
    </label>
  )
}

export function CreatorFilterBar({
  facets,
  matched,
  total,
  page,
  pageCount,
  pageSize,
  sort,
  direction,
}: {
  facets: CreatorFacets
  matched: number
  total: number
  page: number
  pageCount: number
  pageSize: number
  sort: CreatorSort
  direction: "asc" | "desc"
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [pending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)
  const urlSearch = params.get("q") ?? ""
  const [search, setSearch] = useState(urlSearch)
  const [appliedSearch, setAppliedSearch] = useState(urlSearch)
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Same reason as the number fields: typing is local, but Clear and the back button
  // change the query string and the box has to follow.
  if (urlSearch !== appliedSearch) {
    setAppliedSearch(urlSearch)
    setSearch(urlSearch)
  }

  const get = (key: string) => params.get(key) ?? ""

  const push = (next: URLSearchParams) => {
    const query = next.toString()
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }))
  }

  /** Any filter change returns to page one: page 7 of the old result set means nothing. */
  const setParam = (name: string, value: string) => {
    const next = new URLSearchParams(params.toString())
    if (value.trim() === "") next.delete(name)
    else next.set(name, value.trim())
    next.delete("page")
    push(next)
  }

  const toggleParam = (name: string) => {
    const next = new URLSearchParams(params.toString())
    if (next.get(name) === "1") next.delete(name)
    else next.set(name, "1")
    next.delete("page")
    push(next)
  }

  const onSearch = (value: string) => {
    setSearch(value)
    if (debounce.current) clearTimeout(debounce.current)
    debounce.current = setTimeout(() => setParam("q", value), 300)
  }

  const activeCount = useMemo(
    () => FILTER_KEYS.filter((key) => params.get(key)).length,
    [params]
  )

  const clearAll = () => {
    const next = new URLSearchParams(params.toString())
    for (const key of FILTER_KEYS) next.delete(key)
    next.delete("page")
    push(next)
  }

  const goToPage = (target: number) => {
    const next = new URLSearchParams(params.toString())
    if (target <= 1) next.delete("page")
    else next.set("page", String(target))
    push(next)
  }

  const countLabel =
    matched === total
      ? `${total.toLocaleString("en-IN")} ${total === 1 ? "creator" : "creators"}`
      : `${matched.toLocaleString("en-IN")} of ${total.toLocaleString("en-IN")} creators`

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {/* Search takes its own row on phones rather than being squeezed beside the buttons. */}
        <div className="relative order-last w-full min-w-0 sm:order-none sm:w-auto sm:flex-1 sm:max-w-md">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <Input
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Name, creator code, email, or channel"
            aria-label="Search creators"
            className="pl-9"
          />
        </div>
        <Button
          variant="outline"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          data-icon="inline-start"
        >
          <FilterIcon className="size-4" />
          Filters
          {activeCount ? <Badge variant="brand">{activeCount}</Badge> : null}
        </Button>
        {activeCount ? (
          <Button variant="ghost" onClick={clearAll} data-icon="inline-start">
            <XIcon className="size-4" />
            Clear
          </Button>
        ) : null}
        <label className="ml-auto flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
          Sort
          <select
            className="field h-9 w-auto max-w-[11rem] py-0"
            value={sort}
            onChange={(event) => {
              const nextSort = event.target.value as CreatorSort
              const next = new URLSearchParams(params.toString())
              next.set("sort", nextSort)
              next.set("dir", DEFAULT_DESCENDING.includes(nextSort) ? "desc" : "asc")
              next.delete("page")
              push(next)
            }}
            aria-label="Sort creators"
          >
            {CREATOR_SORTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="rounded-md border border-border px-2.5 py-1.5 text-[0.75rem] font-medium text-foreground hover:bg-muted"
            onClick={() => setParam("dir", direction === "asc" ? "desc" : "asc")}
            aria-label={direction === "asc" ? "Sort descending" : "Sort ascending"}
          >
            {direction === "asc" ? "Low first" : "High first"}
          </button>
        </label>
        <span className={cn("text-[0.8125rem] text-muted-foreground", pending && "opacity-60")}>{countLabel}</span>
      </div>

      {open ? (
        <div className="grid grid-cols-1 gap-6 rounded-xl border border-border bg-surface-sunken p-5">
          <Group title="Creator">
            <SelectFilter label="Status" name="status" value={get("status")} options={facets.statuses} onChange={setParam} />
            <SelectFilter
              label="Verification"
              name="verification"
              value={get("verification")}
              options={facets.verifications}
              onChange={setParam}
            />
            <SelectFilter label="Creator type" name="type" value={get("type")} options={facets.creatorTypes} onChange={setParam} />
            <SelectFilter
              label="Blacklist"
              name="blacklisted"
              value={get("blacklisted")}
              options={[
                { value: "0", label: "Not blacklisted" },
                { value: "1", label: "Blacklisted only" },
              ]}
              onChange={setParam}
            />
          </Group>

          <Group title="Category">
            <SelectFilter
              label="Primary category"
              name="category"
              value={get("category")}
              options={facets.primaryCategories}
              onChange={setParam}
            />
            <SelectFilter
              label="Secondary category"
              name="secondary"
              value={get("secondary")}
              options={facets.secondaryCategories}
              onChange={setParam}
            />
            <SelectFilter label="Niche" name="niche" value={get("niche")} options={facets.niches} onChange={setParam} />
            <SelectFilter
              label="Content type"
              name="contentType"
              value={get("contentType")}
              options={facets.contentTypes}
              onChange={setParam}
            />
          </Group>

          <Group title="Creator location">
            <SelectFilter label="Country" name="country" value={get("country")} options={facets.countries} onChange={setParam} />
            <SelectFilter label="State" name="state" value={get("state")} options={facets.states} onChange={setParam} />
            <SelectFilter label="City" name="city" value={get("city")} options={facets.cities} onChange={setParam} />
            <SelectFilter label="Language" name="language" value={get("language")} options={facets.languages} onChange={setParam} />
          </Group>

          <Group title="Audience">
            <SelectFilter
              label="Majority gender"
              name="gender"
              value={get("gender")}
              options={[
                { value: "female", label: "Mostly female" },
                { value: "male", label: "Mostly male" },
              ]}
              onChange={setParam}
            />
            <SelectFilter label="Dominant age group" name="age" value={get("age")} options={AGE_GROUPS} onChange={setParam} />
            <SelectFilter
              label="Audience country"
              name="audienceCountry"
              value={get("audienceCountry")}
              options={facets.audienceCountries}
              onChange={setParam}
            />
            <SelectFilter
              label="Audience city"
              name="audienceCity"
              value={get("audienceCity")}
              options={facets.audienceCities}
              onChange={setParam}
            />
            <SelectFilter
              label="Audience interest"
              name="interest"
              value={get("interest")}
              options={facets.audienceInterests}
              onChange={setParam}
            />
          </Group>

          <Group title="Platform and reach">
            <SelectFilter label="Present on" name="platform" value={get("platform")} options={PLATFORMS} onChange={setParam} />
            <NumberFilter label="Followers from" name="followersMin" value={get("followersMin")} placeholder="10000" onCommit={setParam} />
            <NumberFilter label="Followers to" name="followersMax" value={get("followersMax")} placeholder="500000" onCommit={setParam} />
            <NumberFilter
              label="Subscribers from"
              name="subscribersMin"
              value={get("subscribersMin")}
              placeholder="20000"
              onCommit={setParam}
            />
            <NumberFilter
              label="Subscribers to"
              name="subscribersMax"
              value={get("subscribersMax")}
              placeholder="1000000"
              onCommit={setParam}
            />
          </Group>

          <Group title="Performance">
            <NumberFilter label="Engagement from %" name="engagementMin" value={get("engagementMin")} placeholder="3" onCommit={setParam} />
            <NumberFilter label="Engagement to %" name="engagementMax" value={get("engagementMax")} placeholder="12" onCommit={setParam} />
            <NumberFilter label="Average views from" name="viewsMin" value={get("viewsMin")} placeholder="20000" onCommit={setParam} />
            <NumberFilter label="Average views to" name="viewsMax" value={get("viewsMax")} placeholder="400000" onCommit={setParam} />
          </Group>

          <Group title="Commercial">
            <NumberFilter label="Reel rate from" name="rateMin" value={get("rateMin")} placeholder="5000" onCommit={setParam} />
            <NumberFilter label="Reel rate to" name="rateMax" value={get("rateMax")} placeholder="50000" onCommit={setParam} />
            <NumberFilter
              label="Turnaround within days"
              name="turnaroundMax"
              value={get("turnaroundMax")}
              placeholder="7"
              onCommit={setParam}
            />
          </Group>

          <div className="flex flex-wrap gap-2.5">
            {[
              { key: "brandDeals", label: "Available for brand deals" },
              { key: "affiliate", label: "Available for affiliate" },
              { key: "clipping", label: "Available for clipping" },
            ].map((option) => {
              const active = get(option.key) === "1"
              return (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleParam(option.key)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[0.8125rem] font-medium transition-colors duration-150",
                    active
                      ? "border-coral bg-coral-soft text-coral-ink"
                      : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground"
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {pageCount > 1 || total > 25 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <label className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
            Rows
            <select
              className="field h-9 w-auto py-0"
              value={String(pageSize)}
              onChange={(event) => setParam("perPage", event.target.value)}
              aria-label="Rows per page"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-2">
            <span className="text-[0.8125rem] text-muted-foreground">
              Page {page} of {pageCount}
            </span>
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => goToPage(page - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => goToPage(page + 1)}>
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
