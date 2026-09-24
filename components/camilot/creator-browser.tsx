"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { cn } from "cn"
import {
  ArrowRightIcon,
  BookmarkIcon,
  ColumnsIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react"
import { activateAction, shortlistAction, toggleSaveAction } from "@/lib/actions/campaigns"
import { applyCreatorFilters, type CreatorQuery } from "@/lib/creators/filter"
import { CREDITS_PER_CREATOR, INTERESTS, TIER_LABEL } from "@/lib/domain/constants"
import type { Campaign, CreatorView, FitScore } from "@/lib/domain/types"
import { formatFollowers, formatPercent, platformLabel } from "@/lib/format"
import { CreatorAvatar } from "@/components/camilot/avatar"
import { Eyebrow, Meter, Notice, SegmentedControl, Spinner } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export interface BrowserRow {
  creator: CreatorView
  fit: FitScore | null
  relationship: "recommended" | "shortlisted" | "activated" | null
  saved: boolean
  published: boolean
}

function fitTone(score: number) {
  if (score >= 80) return { ring: "text-success", label: "Strong fit" }
  if (score >= 65) return { ring: "text-coral", label: "Good fit" }
  return { ring: "text-subtle", label: "Partial fit" }
}

/** Compact score dial. The number is the only thing that has to read at a glance. */
function FitDial({ score }: { score: number }) {
  const tone = fitTone(score)
  const circumference = 2 * Math.PI * 20
  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <span className="relative grid size-12 place-items-center">
        <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
          <circle cx="24" cy="24" r="20" fill="none" strokeWidth="3.5" className="stroke-surface-sunken" />
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            strokeWidth="3.5"
            strokeLinecap="round"
            className={cn("stroke-current transition-[stroke-dashoffset] duration-700", tone.ring)}
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - Math.min(100, Math.max(0, score)) / 100)}
          />
        </svg>
        <span className="metric relative text-sm">{score}</span>
      </span>
      <span
        title="Camilot's fit score weighs audience overlap, niche match and content style against this brief."
        className="text-[0.625rem] leading-3 font-medium tracking-[0.04em] text-subtle uppercase"
      >
        {tone.label}
      </span>
    </div>
  )
}

export function CreatorBrowser({
  campaign,
  rows,
  balance,
  sourcing,
}: {
  campaign: Campaign | null
  rows: BrowserRow[]
  balance: number
  sourcing: boolean
}) {
  const router = useRouter()
  const [query, setQuery] = useState<CreatorQuery>({})
  const [scope, setScope] = useState<"recommended" | "all">(sourcing ? "all" : "recommended")
  const [compare, setCompare] = useState<string[]>([])
  const [confirming, setConfirming] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [error, setError] = useState("")
  const [pending, start] = useTransition()

  const filtered = useMemo(() => {
    const base =
      scope === "recommended" && campaign ? rows.filter((row) => row.published && row.relationship) : rows
    return applyCreatorFilters(
      base.map((row) => ({ creator: row.creator, fit: row.fit, saved: row.saved })),
      query
    ).map((row) => rows.find((item) => item.creator.id === row.creator.id)!)
  }, [rows, query, scope, campaign])

  const shortlisted = rows.filter((row) => row.relationship === "shortlisted")
  const cost = shortlisted.length * CREDITS_PER_CREATOR
  const compareRows = rows.filter((row) => compare.includes(row.creator.id))
  const activeFilters = Object.entries(query).filter(
    ([key, value]) => key !== "q" && value !== undefined && value !== ""
  ).length

  function run(task: () => Promise<{ ok: boolean; error?: string }>) {
    setError("")
    start(async () => {
      const result = await task()
      if (!result.ok) setError(result.error ?? "Request failed.")
      else router.refresh()
    })
  }

  function toggleCompare(id: string) {
    setCompare((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length >= 3
          ? current
          : [...current, id]
    )
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      {sourcing ? (
        <Notice tone="warning" title="We're curating your creator shortlist.">
          Your initial creator recommendations will be ready within 12 hours. A specialist is matching
          creators to this brief. You can still browse the demo database below.
        </Notice>
      ) : null}

      {campaign ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-4">
          <div className="min-w-0">
            <Eyebrow>Shortlist</Eyebrow>
            <p className="mt-1.5 text-sm">
              <span className="num font-semibold">{shortlisted.length}</span> selected ·{" "}
              <span className="num font-semibold">{cost}</span> credits to activate ·{" "}
              <span className="num">{balance}</span> available
            </p>
          </div>
          <Button disabled={!shortlisted.length || pending} onClick={() => setConfirming(true)}>
            Activate shortlist
          </Button>
        </div>
      ) : (
        <Notice>Browsing is free. Open a campaign to shortlist and activate creators.</Notice>
      )}

      {error ? <Notice tone="error">{error}</Notice> : null}

      {/* Search and filters ---------------------------------------------- */}
      <div className="grid grid-cols-1 gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {campaign ? (
            <SegmentedControl
              ariaLabel="Creator scope"
              options={[
                { id: "recommended", label: "Recommended" },
                { id: "all", label: "Full database" },
              ]}
              value={scope}
              onChange={setScope}
            />
          ) : null}
          {/* Search takes its own full-width row on phones rather than being squeezed. */}
          <div className="relative order-last w-full min-w-0 sm:order-none sm:w-auto sm:flex-1 sm:max-w-sm">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
            <input
              className="field pl-9"
              placeholder="Search name, niche, city"
              value={query.q ?? ""}
              onChange={(event) => setQuery({ ...query, q: event.target.value })}
            />
          </div>
          <Button variant="outline" onClick={() => setFiltersOpen((value) => !value)}>
            <SlidersHorizontalIcon />
            Filters
            {activeFilters ? (
              <span className="num ml-0.5 grid size-5 place-items-center rounded-full bg-coral text-[0.6875rem] font-semibold text-white">
                {activeFilters}
              </span>
            ) : null}
          </Button>
          {activeFilters ? (
            <Button variant="ghost" size="sm" onClick={() => setQuery({ q: query.q })}>
              <XIcon />
              Clear
            </Button>
          ) : null}
        </div>

        {filtersOpen ? (
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-card p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <select
                className="field"
                aria-label="Platform"
                value={query.platform ?? ""}
                onChange={(event) => setQuery({ ...query, platform: event.target.value || undefined })}
              >
                <option value="">Any platform</option>
                <option value="instagram">Instagram</option>
                <option value="youtube">YouTube</option>
                <option value="tiktok">TikTok</option>
              </select>
              <select
                className="field"
                aria-label="Creator country"
                value={query.country ?? ""}
                onChange={(event) => setQuery({ ...query, country: event.target.value || undefined })}
              >
                <option value="">Any creator country</option>
                {[...new Set(rows.map((row) => row.creator.country))].sort().map((country) => (
                  <option key={country}>{country}</option>
                ))}
              </select>
              <input
                className="field"
                placeholder="City"
                aria-label="City"
                value={query.city ?? ""}
                onChange={(event) => setQuery({ ...query, city: event.target.value })}
              />
              <select
                className="field"
                aria-label="Niche"
                value={query.niche ?? ""}
                onChange={(event) => setQuery({ ...query, niche: event.target.value || undefined })}
              >
                <option value="">Any niche</option>
                {INTERESTS.map((niche) => (
                  <option key={niche}>{niche}</option>
                ))}
              </select>
              <select
                className="field"
                aria-label="Tier"
                value={query.tier ?? ""}
                onChange={(event) => setQuery({ ...query, tier: event.target.value || undefined })}
              >
                <option value="">Any tier</option>
                <option value="nano">Nano</option>
                <option value="micro">Micro</option>
                <option value="mid">Mid</option>
                <option value="macro">Macro</option>
                <option value="mega">Mega</option>
              </select>
              <input
                className="field"
                inputMode="numeric"
                placeholder="Min followers"
                aria-label="Minimum followers"
                value={query.followersMin ?? ""}
                onChange={(event) =>
                  setQuery({ ...query, followersMin: event.target.value ? Number(event.target.value) : undefined })
                }
              />
              <input
                className="field"
                inputMode="numeric"
                placeholder="Max followers"
                aria-label="Maximum followers"
                value={query.followersMax ?? ""}
                onChange={(event) =>
                  setQuery({ ...query, followersMax: event.target.value ? Number(event.target.value) : undefined })
                }
              />
              <input
                className="field"
                inputMode="decimal"
                placeholder="Min engagement %"
                aria-label="Minimum engagement"
                value={query.engagementMin ?? ""}
                onChange={(event) =>
                  setQuery({ ...query, engagementMin: event.target.value ? Number(event.target.value) : undefined })
                }
              />
              <input
                className="field"
                inputMode="numeric"
                placeholder="Min average views"
                aria-label="Minimum average views"
                value={query.viewsMin ?? ""}
                onChange={(event) =>
                  setQuery({ ...query, viewsMin: event.target.value ? Number(event.target.value) : undefined })
                }
              />
              <select
                className="field"
                aria-label="Audience gender"
                value={query.audienceGender ?? ""}
                onChange={(event) => setQuery({ ...query, audienceGender: event.target.value || undefined })}
              >
                <option value="">Any audience gender</option>
                <option value="women">Women-skewed</option>
                <option value="men">Men-skewed</option>
                <option value="balanced">Balanced</option>
              </select>
              <select
                className="field"
                aria-label="Language"
                value={query.language ?? ""}
                onChange={(event) => setQuery({ ...query, language: event.target.value || undefined })}
              >
                <option value="">Any language</option>
                {[...new Set(rows.flatMap((row) => row.creator.languages))].sort().map((language) => (
                  <option key={language}>{language}</option>
                ))}
              </select>
              <input
                className="field"
                placeholder="Content type"
                aria-label="Content type"
                value={query.contentType ?? ""}
                onChange={(event) => setQuery({ ...query, contentType: event.target.value })}
              />
              <input
                className="field"
                inputMode="numeric"
                placeholder="Min fit score"
                aria-label="Minimum fit score"
                value={query.minFit ?? ""}
                onChange={(event) =>
                  setQuery({ ...query, minFit: event.target.value ? Number(event.target.value) : undefined })
                }
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Search and filters do not use credits. Only activation does.
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
          <p className="text-[0.8125rem] text-muted-foreground">
            <span className="num font-medium text-foreground">{filtered.length}</span>{" "}
            {scope === "recommended" && campaign ? "recommended for this brief" : "creators match"}
          </p>
          {compare.length ? (
            <button
              type="button"
              onClick={() => setCompare([])}
              className="flex items-center gap-1.5 text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground"
            >
              <ColumnsIcon className="size-3.5" />
              Comparing {compare.length} · clear
            </button>
          ) : null}
        </div>
      </div>

      {/* Compare --------------------------------------------------------- */}
      {compareRows.length >= 2 ? (
        <div className="scrollbar-slim overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-sunken">
                <th className="px-5 py-3">
                  <span className="eyebrow">Compare</span>
                </th>
                {compareRows.map((row) => (
                  <th key={row.creator.id} className="px-5 py-3 font-medium">
                    {row.creator.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ["Followers", (row: BrowserRow) => formatFollowers(row.creator.metrics.followers)],
                ["Engagement", (row: BrowserRow) => formatPercent(row.creator.metrics.engagementRate)],
                ["Average views", (row: BrowserRow) => formatFollowers(row.creator.metrics.averageViews)],
                ["Niche", (row: BrowserRow) => row.creator.niche],
                ["Country", (row: BrowserRow) => row.creator.country],
                ["Fit", (row: BrowserRow) => (row.fit ? String(row.fit.overall) : "—")],
              ].map(([label, render]) => (
                <tr key={String(label)} className="border-b border-border last:border-b-0">
                  <td className="px-5 py-2.5 text-[0.8125rem] text-muted-foreground">{String(label)}</td>
                  {compareRows.map((row) => (
                    <td key={row.creator.id} className="num px-5 py-2.5 text-[0.8125rem]">
                      {(render as (row: BrowserRow) => string)(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* Results --------------------------------------------------------- */}
      {filtered.length === 0 ? (
        <Notice tone="warning" title="No creators found">
          {sourcing
            ? "Nothing in the demo database matches these filters. Sourcing can still add creators within 12 hours."
            : "Loosen a filter, or switch to the full database. If the market is thin, sourcing can take over."}
        </Notice>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filtered.map((row) => {
            const metrics = row.creator.metrics
            const inCompare = compare.includes(row.creator.id)
            return (
              <article
                key={row.creator.id}
                className={cn(
                  // min-w-0 lets the card be narrower than its longest handle so truncation applies.
                  "grid min-w-0 grid-cols-1 gap-4 rounded-xl border bg-card p-5 transition-[border-color,box-shadow] duration-150 hover:shadow-sm",
                  inCompare ? "border-cobalt/50" : "border-border hover:border-border-strong"
                )}
              >
                <div className="flex items-start gap-4">
                  <CreatorAvatar name={row.creator.name} className="size-11 text-sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-medium">{row.creator.name}</h2>
                      {row.relationship === "activated" ? <Badge variant="success">Activated</Badge> : null}
                      {row.relationship === "shortlisted" ? <Badge variant="brand">Shortlisted</Badge> : null}
                      {row.creator.isDemo ? <Badge variant="outline">Demo</Badge> : null}
                    </div>
                    <p className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">
                      @{row.creator.handle} · {platformLabel(row.creator.platform)} · {row.creator.city}
                    </p>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {TIER_LABEL[row.creator.tier]} · {row.creator.niche}
                      {row.creator.subNiches.length ? ` · ${row.creator.subNiches.slice(0, 2).join(", ")}` : ""}
                    </p>
                  </div>
                  {row.fit ? <FitDial score={row.fit.overall} /> : null}
                </div>

                <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg bg-border">
                  {[
                    ["Followers", formatFollowers(metrics.followers)],
                    ["Engagement", formatPercent(metrics.engagementRate)],
                    ["Avg views", formatFollowers(metrics.averageViews)],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0 bg-surface-sunken px-2.5 py-2.5 sm:px-3">
                      <dt className="eyebrow truncate">{label}</dt>
                      <dd className="num mt-1 text-sm font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>

                {row.fit ? (
                  <div className="rounded-lg border-l-2 border-coral bg-surface-sunken px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <SparklesIcon className="size-3.5 text-coral" />
                      <span className="eyebrow">Why this creator</span>
                    </div>
                    <p className="mt-1.5 text-[0.8125rem] leading-6">{row.fit.reason}</p>
                    <div className="mt-3 grid grid-cols-3 gap-3">
                      {[
                        ["Audience", row.fit.audienceFit],
                        ["Niche", row.fit.nicheFit],
                        ["Content", row.fit.contentFit],
                      ].map(([label, value]) => (
                        <div key={String(label)} className="min-w-0">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-[0.6875rem] text-muted-foreground">{label}</span>
                            <span className="num text-[0.6875rem] font-semibold">{value}</span>
                          </div>
                          <Meter className="mt-1 h-1" value={Number(value)} tone="coral" label={String(label)} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[0.8125rem] leading-6 text-muted-foreground">
                    {metrics.audienceGender.female}% women · {metrics.audienceAge} ·{" "}
                    {row.creator.contentFormats.slice(0, 3).join(", ")}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {campaign ? (
                    <Button
                      variant={row.relationship === "shortlisted" ? "secondary" : "default"}
                      size="sm"
                      disabled={pending || row.relationship === "activated"}
                      onClick={() =>
                        run(() =>
                          shortlistAction(
                            campaign.id,
                            row.creator.id,
                            row.relationship !== "shortlisted" && row.relationship !== "activated"
                          )
                        )
                      }
                    >
                      {row.relationship === "shortlisted"
                        ? "Remove"
                        : row.relationship === "activated"
                          ? "On campaign"
                          : "Shortlist"}
                    </Button>
                  ) : null}
                  <Button
                    nativeButton={false}
                    variant="outline"
                    size="sm"
                    render={
                      <a
                        href={
                          campaign
                            ? `/creators/${row.creator.id}?campaign=${campaign.id}`
                            : `/creators/${row.creator.id}`
                        }
                      />
                    }
                  >
                    Profile
                    <ArrowRightIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={row.saved ? "Remove from saved" : "Save creator"}
                    title={row.saved ? "Saved" : "Save"}
                    disabled={pending}
                    onClick={() => run(() => toggleSaveAction(row.creator.id, !row.saved))}
                  >
                    <BookmarkIcon className={row.saved ? "fill-current text-coral" : undefined} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-auto"
                    aria-pressed={inCompare}
                    onClick={() => toggleCompare(row.creator.id)}
                  >
                    <ColumnsIcon />
                    {inCompare ? "In compare" : "Compare"}
                  </Button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Activate {shortlisted.length} creators</DialogTitle>
            <DialogDescription>
              This will use {cost} credits. You will have {balance - cost} left. Credits are not spent until
              you confirm, and they are not returned if you later change your mind.
            </DialogDescription>
          </DialogHeader>
          {balance < cost ? (
            <Notice tone="error" title="Not enough credits">
              You need {cost} credits and have {balance}. Remove someone from the shortlist, or wait for the
              reset.
            </Notice>
          ) : (
            <ul className="grid grid-cols-1 gap-0">
              {shortlisted.map((row) => (
                <li
                  key={row.creator.id}
                  className="flex items-center justify-between gap-3 border-b border-border py-2.5 text-[0.8125rem] last:border-b-0"
                >
                  <span className="truncate">{row.creator.name}</span>
                  <span className="num shrink-0 text-muted-foreground">{CREDITS_PER_CREATOR} credits</span>
                </li>
              ))}
            </ul>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              disabled={pending || balance < cost || !shortlisted.length}
              onClick={() => {
                if (!campaign) return
                run(async () => {
                  const result = await activateAction(
                    campaign.id,
                    shortlisted.map((row) => row.creator.id)
                  )
                  if (result.ok) setConfirming(false)
                  return result
                })
              }}
            >
              {pending ? <Spinner /> : null}
              {pending ? "Activating" : "Confirm and use credits"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
