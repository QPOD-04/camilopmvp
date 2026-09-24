"use server"

import { redirect } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { assertPublicHttpUrl, extractBrandProfile, pageExcerpt } from "@/lib/brand/extract"
import type { BrandProfile } from "@/lib/domain/types"
import { saveBrand } from "@/lib/db/mutations"
import { failure } from "@/lib/actions/shared"

export async function analyzeBrandAction(formData: FormData) {
  try {
    return await analyzeBrand(formData)
  } catch (error) {
    console.error(error)
    return { ok: false as const, error: error instanceof Error ? error.message : "We couldn't read that brand information." }
  }
}

async function analyzeBrand(formData: FormData) {
  await requireUser()
  const websiteUrl = String(formData.get("websiteUrl") ?? "").trim()
  const manual = String(formData.get("manual") ?? "").trim()
  const file = formData.get("document")
  const warnings: string[] = []
  let documentText = ""
  let documentName = ""
  let page: ReturnType<typeof pageExcerpt> | null = null

  if (file instanceof File && file.size > 0) {
    documentName = file.name
    if (file.size > 5_000_000) {
      warnings.push("That file is over 5 MB. Upload a smaller PDF or paste the description.")
    } else if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer())
        const { extractText } = await import("unpdf")
        const extracted = await extractText(bytes, { mergePages: true })
        documentText = extracted.text.trim()
        if (!documentText) warnings.push("The PDF opened, but no text could be read. Paste the description instead.")
      } catch {
        warnings.push("We couldn't read that PDF. Try another file or describe the product in the text box.")
      }
    } else if (file.type.startsWith("text/") || /\.(txt|md)$/i.test(file.name)) {
      documentText = (await file.text()).slice(0, 20000)
    } else {
      warnings.push("Upload a PDF or a text file. Other formats aren't read yet.")
    }
  }

  if (websiteUrl) {
    try {
      const url = assertPublicHttpUrl(websiteUrl)
      const response = await fetch(url, {
        headers: { "User-Agent": "CamilotBrandBot/0.1" },
        signal: AbortSignal.timeout(8000),
        redirect: "follow",
      })
      if (!response.ok) {
        warnings.push(`The website returned ${response.status}. The profile below only uses what you typed or uploaded.`)
      } else {
        const html = (await response.text()).slice(0, 400_000)
        page = pageExcerpt(html)
        if (!page.pageText && !page.metaDescription) {
          warnings.push("The page loaded, but there wasn't enough readable text to extract a profile.")
        }
      }
    } catch (error) {
      warnings.push(error instanceof Error ? error.message : "We couldn't read that website.")
    }
  }

  if (!websiteUrl && !manual && !documentText) {
    return { ok: false as const, error: "Add a website, a document, or a short description. One is enough." }
  }

  const profile = extractBrandProfile({
    companyName: String(formData.get("companyName") ?? ""),
    websiteUrl,
    pageTitle: page?.title,
    siteName: page?.siteName,
    metaDescription: page?.metaDescription,
    headings: page?.headings,
    pageText: page?.pageText,
    documentText,
    manualText: manual,
  })

  return {
    ok: true as const,
    profile,
    warnings,
    websiteUrl,
    documentName,
    documentText,
    manual,
  }
}

export async function saveBrandAction(payload: {
  websiteUrl: string
  documentName: string
  documentText: string
  manualDescription: string
  profile: BrandProfile
}) {
  const user = await requireUser()
  try {
    if (!payload.profile.brandName.trim() && !payload.profile.product.trim()) {
      return { ok: false as const, error: "Add a brand name or a product before continuing." }
    }
    await saveBrand(user.id, payload)
  } catch (error) {
    return failure(error)
  }
  redirect("/campaigns/new")
}
