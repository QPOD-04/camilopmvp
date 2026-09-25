"use client"

import { useMemo, useRef, useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { FilterIcon, SearchIcon, XIcon } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import type { CreatorDatabaseResult } from "@/lib/db/admin-creators"

/**
 * Search and filters for the creator database.
 *
 * State lives in the URL, so a filtered view is linkable and the server does the filtering.
 * Each change is a navigation; the server component re-queries and returns matching rows.
 */

type Facets = CreatorDatabaseResult["facets"]

const PLATFORMS = [
  { value: "instagram", label: "Instagram" },
  { value: "youtube", label: "YouTube" },
  { value: "tiktok", label: "TikTok" },
]

const AGE_GROUPS = ["13-17", "18-24", "25-34", "35-44", "45+"]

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
}: {
  label: string
  name: string
  value: string
  options: string[] | { value: string; label: string }[]
  onChange: (name: string, value: string) => void
}) {
  const items = options.map((option) => (typeof option === "string" ? { value: option, label: option } : option))
  return (
    <label className="grid grid-cols-1 gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <select className="field" value={value} onChange={(event) => onChange(name, event.target.value)}>
        <option value="">Any</option>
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

export function CreatorFilterBar({ facets, matched, total }: { facets: Facets; matched: number; total: number }) {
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

  const setParam = (name: string, value: string) => {
    const next = new URLSearchParams(params.toString())
    if (value.trim() === "") next.delete(name)
    else next.set(name, value.trim())
    push(next)
  }

  const toggleParam = (name: string) => {
    const next = new URLSearchParams(params.toString())
    if (next.get(name) === "1") next.delete(name)
    else next.set(name, "1")
    push(next)
  }

  const onSearch = (value: string) => {
    setSearch(value)
    if (debounce.current) clearTimeout(debounce.current)
    debounce.current = setTimeout(() => setParam("q", value), 300)
  }

  const activeCount = useMemo(
    () => [...params.keys()].filter((key) => key !== "q" && params.get(key)).length,
    [params]
  )

  const clearAll = () => {
    const next = new URLSearchParams()
    const q = params.get("q")
    if (q) next.set("q", q)
    push(next)
  }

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
        <span className={cn("text-[0.8125rem] text-muted-foreground", pending && "opacity-60")}>
          {matched === total ? `${total} creators` : `${matched} of ${total} creators`}
        </span>
      </div>

      {open ? (
        <div className="grid grid-cols-1 gap-6 rounded-xl border border-border bg-surface-sunken p-5">
          <Group title="Creator">
            <SelectFilter label="Status" name="status" value={get("status")} options={facets.statuses} onChange={setParam} />
            <SelectFilter label="Creator type" name="type" value={get("type")} options={facets.creatorTypes} onChange={setParam} />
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
            <SelectFilter label="Country" name="country" value={get("country")} options={facets.countries} onChange={setParam} />
            <SelectFilter label="State" name="state" value={get("state")} options={facets.states} onChange={setParam} />
            <SelectFilter label="City" name="city" value={get("city")} options={facets.cities} onChange={setParam} />
            <SelectFilter label="Language" name="language" value={get("language")} options={facets.languages} onChange={setParam} />
          </Group>

          <Group title="Platform">
            <SelectFilter label="Present on" name="platform" value={get("platform")} options={PLATFORMS} onChange={setParam} />
          </Group>

          <Group title="Performance">
            <NumberFilter label="Followers from" name="followersMin" value={get("followersMin")} placeholder="10000" onCommit={setParam} />
            <NumberFilter label="Followers to" name="followersMax" value={get("followersMax")} placeholder="500000" onCommit={setParam} />
            <NumberFilter label="Engagement at least %" name="engagementMin" value={get("engagementMin")} placeholder="3" onCommit={setParam} />
            <NumberFilter label="Average views at least" name="viewsMin" value={get("viewsMin")} placeholder="20000" onCommit={setParam} />
          </Group>

          <Group title="Commercial">
            <NumberFilter label="Reel rate from" name="rateMin" value={get("rateMin")} placeholder="5000" onCommit={setParam} />
            <NumberFilter label="Reel rate to" name="rateMax" value={get("rateMax")} placeholder="50000" onCommit={setParam} />
            <NumberFilter label="Turnaround within days" name="turnaroundMax" value={get("turnaroundMax")} placeholder="7" onCommit={setParam} />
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
    </div>
  )
}
