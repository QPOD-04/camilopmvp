"use client"

import { useState, useTransition, type FormEvent } from "react"
import { FileTextIcon, GlobeIcon, PencilLineIcon, SparklesIcon } from "lucide-react"
import { analyzeBrandAction, saveBrandAction } from "@/lib/actions/brand"
import type { BrandProfile, FieldConfidence } from "@/lib/domain/types"
import { Eyebrow, Field, Notice, Section, Spinner } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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

const CONFIDENCE: Record<FieldConfidence, { label: string; variant: "success" | "warning" | "outline" }> = {
  provided: { label: "From your input", variant: "success" },
  inferred: { label: "Inferred — check it", variant: "warning" },
  unavailable: { label: "Not identified", variant: "outline" },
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
    <div className="grid grid-cols-1 gap-12">
      <Section
        eyebrow="Inputs"
        title="Give Camilot something to read"
        description="Use one input, or combine them. Empty fields stay empty — nothing is invented."
      >
        <form id="brand-inputs" onSubmit={analyze} className="grid grid-cols-1 gap-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <label className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-5 transition-colors duration-150 focus-within:border-ring">
              <span className="flex items-center gap-2">
                <GlobeIcon className="size-4 text-coral" />
                <span className="text-sm font-medium">Website</span>
              </span>
              <input name="websiteUrl" defaultValue={websiteUrl} placeholder="https://" className="field" />
              <span className="text-xs leading-5 text-muted-foreground">
                The fastest route. We read the public pages.
              </span>
            </label>
            <label className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-5 transition-colors duration-150 focus-within:border-ring">
              <span className="flex items-center gap-2">
                <FileTextIcon className="size-4 text-cobalt" />
                <span className="text-sm font-medium">PDF or text file</span>
              </span>
              <input
                name="document"
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain"
                className="field cursor-pointer pt-2 text-xs"
              />
              <span className="text-xs leading-5 text-muted-foreground">
                A deck, a one-pager, or a brand guideline.
              </span>
            </label>
            <label className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-5 transition-colors duration-150 focus-within:border-ring">
              <span className="flex items-center gap-2">
                <PencilLineIcon className="size-4 text-foreground" />
                <span className="text-sm font-medium">Describe it</span>
              </span>
              <Textarea
                name="manual"
                defaultValue={manual}
                placeholder="Who it's for, what it costs, what makes it different."
                className="min-h-20"
              />
            </label>
          </div>
          {error ? <Notice tone="error">{error}</Notice> : null}
          {warnings.map((warning) => (
            <Notice key={warning} tone="warning">
              {warning}
            </Notice>
          ))}
          <div>
            <Button type="submit" variant="brand" disabled={pending}>
              {pending ? <Spinner /> : <SparklesIcon />}
              {pending ? "Reading" : "Build a brand profile"}
            </Button>
          </div>
        </form>
      </Section>

      {profile ? (
        <Section
          eyebrow="Review"
          title="Check what we found"
          description="Edit anything that is wrong. If a field says “Not identified”, we did not guess."
        >
          <form
            className="grid grid-cols-1 gap-8"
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
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {FIELDS.map((field) => {
                const confidence = CONFIDENCE[profile.confidence[field.key] ?? "unavailable"]
                return (
                  <Field
                    key={field.key}
                    className={field.multiline ? "md:col-span-2" : ""}
                    label={
                      <span className="flex flex-wrap items-center gap-2">
                        {field.label}
                        <Badge variant={confidence.variant}>{confidence.label}</Badge>
                      </span>
                    }
                  >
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
                  </Field>
                )
              })}
            </div>
            {error ? <Notice tone="error">{error}</Notice> : null}
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
              <Button type="submit" disabled={pending}>
                {pending ? <Spinner /> : null}
                {pending ? "Saving" : "Continue to campaign"}
              </Button>
              <p className="text-xs text-muted-foreground">
                You can edit the brand profile later from any campaign brief.
              </p>
            </div>
          </form>
        </Section>
      ) : (
        <div className="rounded-xl border border-dashed border-border-strong bg-card p-8 text-center">
          <Eyebrow>Step 2 waits here</Eyebrow>
          <p className="mt-2.5 text-sm leading-6 text-muted-foreground">
            Once Camilot has read your brand, the extracted profile appears here for review.
          </p>
        </div>
      )}
    </div>
  )
}
