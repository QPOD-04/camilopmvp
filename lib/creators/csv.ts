import type { CreatorInput, Currency, Platform } from "@/lib/domain/types"

function parseCsv(text: string) {
  const rows: string[][] = []
  let cell = ""
  let row: string[] = []
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += char
    } else if (char === '"') quoted = true
    else if (char === ",") {
      row.push(cell)
      cell = ""
    } else if (char === "\n") {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
    } else if (char !== "\r") cell += char
  }
  if (cell.length || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((item) => item.some((value) => value.trim()))
}

function list(value: string) {
  return value
    .split(/[|;]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function num(value: string) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function parseCreatorCsv(text: string) {
  const table = parseCsv(text)
  if (table.length < 2) return { rows: [] as CreatorInput[], errors: ["The CSV needs a header row and at least one creator."] }
  const header = table[0].map((item) => item.trim())
  const errors: string[] = []
  const rows: CreatorInput[] = []
  table.slice(1).forEach((cols, index) => {
    const data = Object.fromEntries(header.map((key, i) => [key, cols[i]?.trim() ?? ""]))
    const platform = data.platform?.toLowerCase()
    if (!["instagram", "youtube", "tiktok"].includes(platform)) {
      errors.push(`Row ${index + 2}: platform must be instagram, youtube, or tiktok.`)
      return
    }
    const currency = data.rateCurrency?.toUpperCase()
    rows.push({
      name: data.name ?? "",
      handle: data.handle ?? "",
      platform: platform as Platform,
      country: data.country ?? "",
      city: data.city ?? "",
      niche: data.niche ?? "",
      subNiches: list(data.subNiches ?? ""),
      languages: list(data.languages ?? "English"),
      contentFormats: list(data.contentFormats ?? "Reel"),
      creatorType: data.creatorType || "Creator",
      previousCategories: list(data.previousCategories ?? data.niche ?? ""),
      tags: list(data.tags ?? ""),
      internalNotes: data.internalNotes || data.notes || "",
      followers: num(data.followers),
      averageViews: num(data.averageViews),
      engagementRate: num(data.engagementRate),
      audienceAge: data.audienceAge || "25-34",
      audienceFemale: num(data.audienceFemale || "50"),
      audienceMale: num(data.audienceMale || "50"),
      rateMin: data.rateMin ? num(data.rateMin) : null,
      rateMax: data.rateMax ? num(data.rateMax) : null,
      rateCurrency: currency === "INR" || currency === "USD" ? (currency as Currency) : null,
      averageVideoDurationSec: num(data.averageVideoDurationSec || "25"),
      isDemo: data.isDemo === "true" || data.isDemo === "1",
    })
  })
  return { rows, errors }
}

export const CREATOR_CSV_TEMPLATE = `name,handle,platform,country,city,niche,subNiches,followers,averageViews,engagementRate,audienceAge,audienceFemale,audienceMale,languages,contentFormats,creatorType,previousCategories,tags,rateMin,rateMax,rateCurrency,averageVideoDurationSec,internalNotes,isDemo
Demo Example,demo.example,instagram,India,Mumbai,Beauty,Skincare|SPF,48000,12000,4.2,25-34,70,28,English|Hindi,Reel|Story,Reviewer,Beauty,skincare,18000,32000,INR,24,Fictional import example,true
`
