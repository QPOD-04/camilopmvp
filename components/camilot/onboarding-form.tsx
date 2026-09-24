"use client"

import { useState, useTransition, type FormEvent } from "react"
import { analyzeBrandAction, saveBrandAction } from "@/lib/actions/brand"
import type { BrandProfile, FieldConfidence } from "@/lib/domain/types"
import { Notice } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

const FIELDS: { key: keyof BrandProfile; label: string; multiline?: boolean }[] = [
  { key: "brandName", label: "Brand name" },
  { key: "product", label: "Product or service" },
  { key: "category", label: "Category" },
  { key: "valueProposition", label: "Value proposition", multiline: true },
  { key: "positioning", label: "Product positioning", multiline: true },
  { key: "targetCustomer", label: "Target customer" },
  { key: "geographicAvailability", label: "Geographic availability" },
  { key: "priceAov", label: "Price or AOV, if known" },
  { key: "tone", label: "Brand tone" },
  { key: "differentiators", label: "Key differentiators", multiline: true },
  { key: "benefits", label: "Product benefits", multiline: true },
  { key: "competitors", label: "Competitor notes", multiline: true },
]

const CONFIDENCE: Record<FieldConfidence, string> = {
  provided: "From your input",
  inferred: "Inferred — please check",
  unavailable: "Not identified",
}

export function OnboardingForm({ companyName }: { companyName: string }) {
  const [websiteUrl, setWebsiteUrl] = useState("")
  const [manual, setManual] = useState("")
  const [documentName, setDocumentName] = useState("")
  const [documentText, setDocumentText] = useState("")
  const [profile, setProfile] = useState<BrandProfile | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [error, setError] = useState("")
  const [pending, start] = useTransition()

  function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setError("")
    start(async () => {
      try {
        formData.set("companyName", companyName)
        const result = await analyzeBrandAction(formData)
        if (!result.ok) {
          setError(result.error)
          return
        }
        setProfile(result.profile)
        setWarnings(result.warnings)
        setWebsiteUrl(result.websiteUrl)
        setDocumentName(result.documentName)
        setDocumentText(result.documentText)
        setManual(result.manual)
      } catch (error) {
        setError(error instanceof Error ? error.message : "We couldn't build a profile.")
      }
    })
  }

  function edit(key: keyof BrandProfile, value: string) {
    setProfile((current) => {
      if (!current || key === "confidence") return current
      return {
        ...current,
        [key]: value,
        confidence: { ...current.confidence, [key]: value.trim() ? "provided" : "unavailable" },
      }
    })
  }

  return (
    <div className="grid gap-8">
      <form id="brand-inputs" onSubmit={analyze} className="grid gap-6">
        <p className="text-sm text-muted-foreground">Use one input, or combine them. Empty fields stay empty.</p>
        <div className="grid gap-5 lg:grid-cols-3">
          <label className="grid gap-2 rounded-2xl border border-border bg-card p-4">
            <span className="text-sm font-medium">Website</span>
            <input name="websiteUrl" defaultValue={websiteUrl} placeholder="https://" className="field" />
          </label>
          <label className="grid gap-2 rounded-2xl border border-border bg-card p-4">
            <span className="text-sm font-medium">PDF or text file</span>
            <input name="document" type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" className="text-sm" />
          </label>
          <label className="grid gap-2 rounded-2xl border border-border bg-card p-4 lg:col-span-1">
            <span className="text-sm font-medium">Describe it</span>
            <Textarea name="manual" defaultValue={manual} placeholder="Who it's for, what it costs, what makes it different." className="min-h-24" />
          </label>
        </div>
        {error ? <Notice tone="error">{error}</Notice> : null}
        {warnings.map((warning) => (
          <Notice key={warning} tone="warning">{warning}</Notice>
        ))}
        <Button type="submit" disabled={pending} className="h-10 w-fit px-4">
          {pending ? "Reading…" : "Build a brand profile"}
        </Button>
      </form>

      {profile ? (
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            setError("")
            start(async () => {
              const result = await saveBrandAction({
                websiteUrl,
                documentName,
                documentText,
                manualDescription: manual,
                profile,
              })
              if (result && !result.ok) setError(result.error)
            })
          }}
        >
          <div>
            <h2 className="text-3xl">Check what we found</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Edit anything that is wrong. If a field says “Not identified”, we did not guess.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {FIELDS.map((field) => (
              <label key={field.key} className={`grid gap-2 ${field.multiline ? "md:col-span-2" : ""}`}>
                <span className="flex items-center justify-between gap-3">
                  <Label>{field.label}</Label>
                  <span className="text-xs text-muted-foreground">{CONFIDENCE[profile.confidence[field.key] ?? "unavailable"]}</span>
                </span>
                {field.multiline ? (
                  <Textarea
                    value={String(profile[field.key] ?? "")}
                    onChange={(event) => edit(field.key, event.target.value)}
                    placeholder="Not identified"
                    className="min-h-20"
                  />
                ) : (
                  <input
                    value={String(profile[field.key] ?? "")}
                    onChange={(event) => edit(field.key, event.target.value)}
                    placeholder="Not identified"
                    className="field"
                  />
                )}
              </label>
            ))}
          </div>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button type="submit" disabled={pending} className="h-10 w-fit px-4">
            {pending ? "Saving…" : "Continue to campaign"}
          </Button>
        </form>
      ) : null}
    </div>
  )
}
