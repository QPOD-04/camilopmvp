"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  adminAssignAction,
  adminDeleteCreatorAction,
  adminExpireCreditsAction,
  adminImportAction,
  adminNoteAction,
  adminPublishAction,
  adminRequestStatusAction,
  adminSaveCreatorAction,
} from "@/lib/actions/campaigns"
import { parseCreatorCsv } from "@/lib/creators/csv"
import type { CreatorInput, CreatorView, ManagedStatus } from "@/lib/domain/types"
import { Notice } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export function NoteForm({ targetType, targetId }: { targetType: "campaign" | "request" | "user" | "creator"; targetId: string }) {
  const router = useRouter()
  const [body, setBody] = useState("")
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        start(async () => {
          const result = await adminNoteAction(targetType, targetId, body)
          if (!result.ok) setError(result.error)
          else {
            setBody("")
            router.refresh()
          }
        })
      }}
    >
      <Textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder="Internal note" />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button type="submit" disabled={pending} className="h-9 w-fit">Save note</Button>
    </form>
  )
}

export function RequestStatusForm({ requestId, status }: { requestId: string; status: ManagedStatus }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <select
      className="field"
      defaultValue={status}
      disabled={pending}
      onChange={(event) => start(async () => { await adminRequestStatusAction(requestId, event.target.value as ManagedStatus); router.refresh() })}
    >
      <option value="new">New</option>
      <option value="reviewing">Reviewing</option>
      <option value="contacted">Contacted</option>
      <option value="closed">Closed</option>
    </select>
  )
}

export function PublishButton({ campaignId }: { campaignId: string }) {
  const router = useRouter()
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  return (
    <div className="grid gap-2">
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button className="h-10 w-fit" disabled={pending} onClick={() => start(async () => {
        const result = await adminPublishAction(campaignId)
        if (!result.ok) setError(result.error)
        else router.refresh()
      })}>Publish creator shortlist</Button>
    </div>
  )
}

export function AssignCreator({ campaignId, creators }: { campaignId: string; creators: { id: string; name: string; handle: string; niche: string; country: string }[] }) {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const matches = creators.filter((creator) => `${creator.name} ${creator.handle} ${creator.niche} ${creator.country}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8)
  return (
    <div className="grid gap-2">
      <input className="field" placeholder="Search creators to assign" value={q} onChange={(event) => setQ(event.target.value)} />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <ul className="grid gap-2">
        {q && matches.map((creator) => (
          <li key={creator.id} className="flex items-center justify-between gap-3 text-sm">
            <span>{creator.name} · {creator.niche} · {creator.country}</span>
            <Button variant="outline" className="h-8" disabled={pending} onClick={() => start(async () => {
              const result = await adminAssignAction(campaignId, creator.id)
              if (!result.ok) setError(result.error)
              else router.refresh()
            })}>Add</Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ExpireCreditsButton({ userId }: { userId: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <Button variant="outline" className="h-8" disabled={pending} onClick={() => start(async () => { await adminExpireCreditsAction(userId); router.refresh() })}>
      Expire cycle
    </Button>
  )
}

const EMPTY: CreatorInput = {
  name: "",
  handle: "",
  platform: "instagram",
  country: "",
  city: "",
  niche: "",
  subNiches: [],
  languages: ["English"],
  contentFormats: ["Reel"],
  creatorType: "Reviewer",
  previousCategories: [],
  tags: [],
  internalNotes: "",
  followers: 0,
  averageViews: 0,
  engagementRate: 0,
  audienceAge: "25-34",
  audienceFemale: 50,
  audienceMale: 48,
  rateMin: null,
  rateMax: null,
  rateCurrency: "INR",
  averageVideoDurationSec: 25,
  isDemo: true,
}

export function CreatorForm({ creator }: { creator?: CreatorView }) {
  const router = useRouter()
  const initial: CreatorInput = creator
    ? {
        ...EMPTY,
        name: creator.name,
        handle: creator.handle,
        platform: creator.platform,
        country: creator.country,
        city: creator.city,
        niche: creator.niche,
        subNiches: creator.subNiches,
        languages: creator.languages,
        contentFormats: creator.contentFormats,
        creatorType: creator.creatorType,
        previousCategories: creator.previousCategories,
        tags: creator.tags,
        internalNotes: creator.internalNotes,
        followers: creator.metrics.followers,
        averageViews: creator.metrics.averageViews,
        engagementRate: creator.metrics.engagementRate,
        audienceAge: creator.metrics.audienceAge,
        audienceFemale: creator.metrics.audienceGender.female,
        audienceMale: creator.metrics.audienceGender.male,
        rateMin: creator.metrics.estimatedRateMin,
        rateMax: creator.metrics.estimatedRateMax,
        rateCurrency: creator.metrics.rateCurrency,
        averageVideoDurationSec: creator.metrics.averageVideoDurationSec,
        isDemo: creator.isDemo,
      }
    : EMPTY
  const [form, setForm] = useState(initial)
  const [error, setError] = useState("")
  const [pending, start] = useTransition()

  function set<K extends keyof CreatorInput>(key: K, value: CreatorInput[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        start(async () => {
          const result = await adminSaveCreatorAction({
            ...form,
            subNiches: typeof form.subNiches === "string" ? String(form.subNiches).split("|").filter(Boolean) : form.subNiches,
          }, creator?.id)
          if (!result.ok) setError(result.error)
          else router.push("/admin/creators")
        })
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1"><Label>Name</Label><input className="field" value={form.name} onChange={(event) => set("name", event.target.value)} /></label>
        <label className="grid gap-1"><Label>Handle</Label><input className="field" value={form.handle} onChange={(event) => set("handle", event.target.value)} /></label>
        <label className="grid gap-1"><Label>Platform</Label>
          <select className="field" value={form.platform} onChange={(event) => set("platform", event.target.value as CreatorInput["platform"])}>
            <option value="instagram">Instagram</option>
            <option value="youtube">YouTube</option>
            <option value="tiktok">TikTok</option>
          </select>
        </label>
        <label className="grid gap-1"><Label>Country</Label><input className="field" value={form.country} onChange={(event) => set("country", event.target.value)} /></label>
        <label className="grid gap-1"><Label>City</Label><input className="field" value={form.city} onChange={(event) => set("city", event.target.value)} /></label>
        <label className="grid gap-1"><Label>Niche</Label><input className="field" value={form.niche} onChange={(event) => set("niche", event.target.value)} /></label>
        <label className="grid gap-1"><Label>Sub-niches</Label><input className="field" value={form.subNiches.join("|")} onChange={(event) => set("subNiches", event.target.value.split("|").map((item) => item.trim()).filter(Boolean))} /></label>
        <label className="grid gap-1"><Label>Followers</Label><input className="field" value={form.followers} onChange={(event) => set("followers", Number(event.target.value))} /></label>
        <label className="grid gap-1"><Label>Average views</Label><input className="field" value={form.averageViews} onChange={(event) => set("averageViews", Number(event.target.value))} /></label>
        <label className="grid gap-1"><Label>Engagement %</Label><input className="field" value={form.engagementRate} onChange={(event) => set("engagementRate", Number(event.target.value))} /></label>
        <label className="grid gap-1"><Label>Languages</Label><input className="field" value={form.languages.join("|")} onChange={(event) => set("languages", event.target.value.split("|").filter(Boolean))} /></label>
        <label className="grid gap-1"><Label>Formats</Label><input className="field" value={form.contentFormats.join("|")} onChange={(event) => set("contentFormats", event.target.value.split("|").filter(Boolean))} /></label>
      </div>
      <label className="grid gap-1"><Label>Internal notes</Label><Textarea value={form.internalNotes} onChange={(event) => set("internalNotes", event.target.value)} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isDemo} onChange={(event) => set("isDemo", event.target.checked)} /> Mark as demo data</label>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="h-10 w-fit">{pending ? "Saving…" : "Save creator"}</Button>
        {creator ? (
          <Button type="button" variant="outline" className="h-10" onClick={() => start(async () => {
            const result = await adminDeleteCreatorAction(creator.id)
            if (!result.ok) setError(result.error)
            else router.push("/admin/creators")
          })}>Delete</Button>
        ) : null}
      </div>
    </form>
  )
}

export function ImportForm() {
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        const file = (event.currentTarget.elements.namedItem("file") as HTMLInputElement).files?.[0]
        if (!file) return
        start(async () => {
          const text = await file.text()
          const parsed = parseCreatorCsv(text)
          if (!parsed.rows.length) {
            setError(parsed.errors.join(" ") || "No rows found.")
            return
          }
          const result = await adminImportAction(parsed.rows)
          if (!result.ok) setError(result.error)
          else setMessage(`Created ${result.created}, updated ${result.updated}. ${[...parsed.errors, ...result.errors].join(" ")}`)
        })
      }}
    >
      <input name="file" type="file" accept=".csv,text/csv" />
      {error ? <Notice tone="error">{error}</Notice> : null}
      {message ? <Notice tone="success">{message}</Notice> : null}
      <Button type="submit" disabled={pending} className="h-10 w-fit">{pending ? "Importing…" : "Import CSV"}</Button>
    </form>
  )
}
