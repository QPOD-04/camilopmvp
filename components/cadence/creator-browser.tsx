"use client"

import Link from "next/link"
import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { activateAction, shortlistAction, toggleSaveAction } from "@/lib/actions/campaigns"
import { applyCreatorFilters, type CreatorQuery } from "@/lib/creators/filter"
import { CREDITS_PER_CREATOR, INTERESTS } from "@/lib/domain/constants"
import type { Campaign, CreatorView, FitScore } from "@/lib/domain/types"
import { formatFollowers, formatPercent, platformLabel } from "@/lib/format"
import { CreatorAvatar } from "@/components/cadence/avatar"
import { Notice } from "@/components/cadence/bits"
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
  const [error, setError] = useState("")
  const [pending, start] = useTransition()

  const filtered = useMemo(() => {
    const base = scope === "recommended" && campaign
      ? rows.filter((row) => row.published && row.relationship)
      : rows
    return applyCreatorFilters(
      base.map((row) => ({ creator: row.creator, fit: row.fit, saved: row.saved })),
      query
    ).map((row) => rows.find((item) => item.creator.id === row.creator.id)!)
  }, [rows, query, scope, campaign])

  const shortlisted = rows.filter((row) => row.relationship === "shortlisted")
  const cost = shortlisted.length * CREDITS_PER_CREATOR
  const compareRows = rows.filter((row) => compare.includes(row.creator.id))

  function run(task: () => Promise<{ ok: boolean; error?: string }>) {
    setError("")
    start(async () => {
      const result = await task()
      if (!result.ok) setError(result.error ?? "Request failed.")
      else router.refresh()
    })
  }

  return (
    <div className="grid gap-5">
      {sourcing ? (
        <Notice tone="warning" title="We're curating your creator shortlist.">
          Your initial creator recommendations will be ready within 12 hours. A specialist is matching creators to this brief. You can still browse the demo database below.
        </Notice>
      ) : null}
      {campaign ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
          <p className="text-sm">
            You have selected <span className="font-medium">{shortlisted.length} creators</span>. This will use{" "}
            <span className="font-medium">{cost} credits</span>. {balance} remaining.
          </p>
          <Button className="h-10" disabled={!shortlisted.length || pending} onClick={() => setConfirming(true)}>
            Activate shortlist
          </Button>
        </div>
      ) : (
        <Notice>Browsing is free. Open a campaign to shortlist and activate creators.</Notice>
      )}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="grid gap-3 rounded-3xl border border-border bg-card p-4">
        <div className="flex flex-wrap gap-2">
          {campaign ? (
            <>
              <button type="button" className={`rounded-full border px-3 py-1.5 text-sm ${scope === "recommended" ? "bg-primary text-primary-foreground" : ""}`} onClick={() => setScope("recommended")}>Recommended</button>
              <button type="button" className={`rounded-full border px-3 py-1.5 text-sm ${scope === "all" ? "bg-primary text-primary-foreground" : ""}`} onClick={() => setScope("all")}>Full database</button>
            </>
          ) : null}
          <input className="field max-w-xs" placeholder="Search name, niche, city" value={query.q ?? ""} onChange={(event) => setQuery({ ...query, q: event.target.value })} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <select className="field" value={query.platform ?? ""} onChange={(event) => setQuery({ ...query, platform: event.target.value || undefined })}>
            <option value="">Any platform</option>
            <option value="instagram">Instagram</option>
            <option value="youtube">YouTube</option>
            <option value="tiktok">TikTok</option>
          </select>
          <select className="field" value={query.country ?? ""} onChange={(event) => setQuery({ ...query, country: event.target.value || undefined })}>
            <option value="">Any creator country</option>
            {[...new Set(rows.map((row) => row.creator.country))].sort().map((country) => (
              <option key={country}>{country}</option>
            ))}
          </select>
          <input className="field" placeholder="City" value={query.city ?? ""} onChange={(event) => setQuery({ ...query, city: event.target.value })} />
          <select className="field" value={query.niche ?? ""} onChange={(event) => setQuery({ ...query, niche: event.target.value || undefined })}>
            <option value="">Any niche</option>
            {INTERESTS.map((niche) => (
              <option key={niche}>{niche}</option>
            ))}
          </select>
          <select className="field" value={query.tier ?? ""} onChange={(event) => setQuery({ ...query, tier: event.target.value || undefined })}>
            <option value="">Any tier</option>
            <option value="nano">Nano</option>
            <option value="micro">Micro</option>
            <option value="mid">Mid</option>
            <option value="macro">Macro</option>
            <option value="mega">Mega</option>
          </select>
          <input className="field" inputMode="numeric" placeholder="Min followers" value={query.followersMin ?? ""} onChange={(event) => setQuery({ ...query, followersMin: event.target.value ? Number(event.target.value) : undefined })} />
          <input className="field" inputMode="numeric" placeholder="Max followers" value={query.followersMax ?? ""} onChange={(event) => setQuery({ ...query, followersMax: event.target.value ? Number(event.target.value) : undefined })} />
          <input className="field" inputMode="decimal" placeholder="Min engagement %" value={query.engagementMin ?? ""} onChange={(event) => setQuery({ ...query, engagementMin: event.target.value ? Number(event.target.value) : undefined })} />
          <input className="field" inputMode="numeric" placeholder="Min average views" value={query.viewsMin ?? ""} onChange={(event) => setQuery({ ...query, viewsMin: event.target.value ? Number(event.target.value) : undefined })} />
          <select className="field" value={query.audienceGender ?? ""} onChange={(event) => setQuery({ ...query, audienceGender: event.target.value || undefined })}>
            <option value="">Any audience gender</option>
            <option value="women">Women-skewed</option>
            <option value="men">Men-skewed</option>
            <option value="balanced">Balanced</option>
          </select>
          <select className="field" value={query.language ?? ""} onChange={(event) => setQuery({ ...query, language: event.target.value || undefined })}>
            <option value="">Any language</option>
            {[...new Set(rows.flatMap((row) => row.creator.languages))].sort().map((language) => (
              <option key={language}>{language}</option>
            ))}
          </select>
          <input className="field" placeholder="Content type" value={query.contentType ?? ""} onChange={(event) => setQuery({ ...query, contentType: event.target.value })} />
          <input className="field" inputMode="numeric" placeholder="Min fit score" value={query.minFit ?? ""} onChange={(event) => setQuery({ ...query, minFit: event.target.value ? Number(event.target.value) : undefined })} />
        </div>
        <p className="text-xs text-muted-foreground">{filtered.length} creators match. Search and filters do not use credits.</p>
      </div>

      {compareRows.length >= 2 ? (
        <div className="overflow-x-auto rounded-3xl border border-border bg-card">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="p-3 font-medium">Compare</th>
                {compareRows.map((row) => (
                  <th key={row.creator.id} className="p-3 font-medium">{row.creator.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ["Followers", (row: BrowserRow) => formatFollowers(row.creator.metrics.followers)],
                ["Engagement", (row: BrowserRow) => formatPercent(row.creator.metrics.engagementRate)],
                ["Views", (row: BrowserRow) => formatFollowers(row.creator.metrics.averageViews)],
                ["Niche", (row: BrowserRow) => row.creator.niche],
                ["Country", (row: BrowserRow) => row.creator.country],
                ["Fit", (row: BrowserRow) => (row.fit ? String(row.fit.overall) : "—")],
              ].map(([label, render]) => (
                <tr key={String(label)} className="border-b border-border">
                  <td className="p-3 text-muted-foreground">{String(label)}</td>
                  {compareRows.map((row) => (
                    <td key={row.creator.id} className="p-3">{(render as (row: BrowserRow) => string)(row)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <Notice tone="warning" title="No creators found">
          {sourcing
            ? "Nothing in the demo database matches these filters. Sourcing can still add creators within 12 hours."
            : "Loosen a filter, or switch to the full database. If the market is thin, sourcing can take over."}
        </Notice>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((row) => (
            <article key={row.creator.id} className="grid gap-3 rounded-3xl border border-border bg-card p-4">
              <div className="flex gap-3">
                <CreatorAvatar name={row.creator.name} className="size-12 text-sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl">{row.creator.name}</h2>
                    {row.creator.isDemo ? <Badge variant="outline">Demo</Badge> : null}
                    {row.relationship === "activated" ? <Badge>Activated</Badge> : null}
                    {row.relationship === "shortlisted" ? <Badge variant="secondary">Shortlisted</Badge> : null}
                  </div>
                  <p className="text-sm text-muted-foreground">@{row.creator.handle} · {platformLabel(row.creator.platform)} · {row.creator.city}</p>
                </div>
                {row.fit ? (
                  <div className="text-right">
                    <p className="font-heading text-3xl leading-none">{row.fit.overall}</p>
                    <p className="text-xs text-muted-foreground">fit</p>
                  </div>
                ) : null}
              </div>
              <p className="text-sm text-muted-foreground">
                {formatFollowers(row.creator.metrics.followers)} followers · {formatPercent(row.creator.metrics.engagementRate)} engagement · {formatFollowers(row.creator.metrics.averageViews)} avg views
              </p>
              <p className="text-sm">{row.creator.niche} · {row.creator.subNiches.slice(0, 2).join(", ")} · {row.creator.metrics.audienceGender.female}% women · {row.creator.metrics.audienceAge}</p>
              {row.fit ? <p className="text-sm leading-6">{row.fit.reason}</p> : null}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" className="h-9" render={<Link href={campaign ? `/creators/${row.creator.id}?campaign=${campaign.id}` : `/creators/${row.creator.id}`} />}>View profile</Button>
                <Button variant="outline" className="h-9" disabled={pending} onClick={() => run(() => toggleSaveAction(row.creator.id, !row.saved))}>{row.saved ? "Saved" : "Save"}</Button>
                {campaign ? (
                  <Button
                    variant="outline"
                    className="h-9"
                    disabled={pending || row.relationship === "activated"}
                    onClick={() => run(() => shortlistAction(campaign.id, row.creator.id, row.relationship !== "shortlisted" && row.relationship !== "activated"))}
                  >
                    {row.relationship === "shortlisted" ? "Remove" : row.relationship === "activated" ? "On campaign" : "Shortlist"}
                  </Button>
                ) : null}
                <button
                  type="button"
                  className="text-sm underline"
                  onClick={() =>
                    setCompare((current) =>
                      current.includes(row.creator.id)
                        ? current.filter((id) => id !== row.creator.id)
                        : current.length >= 3
                          ? current
                          : [...current, row.creator.id]
                    )
                  }
                >
                  {compare.includes(row.creator.id) ? "In compare" : "Compare"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Activate {shortlisted.length} creators</DialogTitle>
            <DialogDescription>
              This will use {cost} credits. You will have {balance - cost} left. Credits are not spent until you confirm, and they are not returned if you later change your mind.
            </DialogDescription>
          </DialogHeader>
          {balance < cost ? (
            <Notice tone="error" title="Not enough credits">
              You need {cost} credits and have {balance}. Remove someone from the shortlist, or wait for the reset.
            </Notice>
          ) : (
            <ul className="grid gap-1 text-sm">
              {shortlisted.map((row) => (
                <li key={row.creator.id}>{row.creator.name} · {CREDITS_PER_CREATOR} credits</li>
              ))}
            </ul>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button
              disabled={pending || balance < cost || !shortlisted.length}
              onClick={() => {
                if (!campaign) return
                run(async () => {
                  const result = await activateAction(campaign.id, shortlisted.map((row) => row.creator.id))
                  if (result.ok) setConfirming(false)
                  return result
                })
              }}
            >
              {pending ? "Activating…" : "Confirm and use credits"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
