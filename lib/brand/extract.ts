import type { BrandProfile, FieldConfidence } from "@/lib/domain/types"

const CATEGORIES: { name: string; words: string[] }[] = [
  { name: "Beauty", words: ["skincare", "serum", "makeup", "beauty", "spf", "moisturizer", "haircare"] },
  { name: "Fashion", words: ["apparel", "clothing", "fashion", "wardrobe", "sneakers", "denim"] },
  { name: "Fitness", words: ["fitness", "workout", "protein", "gym", "yoga", "supplement"] },
  { name: "Food", words: ["snack", "coffee", "food", "beverage", "restaurant", "recipe", "chocolate"] },
  { name: "Tech", words: ["software", "app", "gadget", "headphones", "saas", "device", "ai "] },
  { name: "Gaming", words: ["gaming", "game", "esports", "controller"] },
  { name: "Finance", words: ["finance", "invest", "banking", "insurance", "credit card", "fintech"] },
  { name: "Travel", words: ["travel", "hotel", "airline", "luggage", "itinerary"] },
  { name: "Parenting", words: ["parent", "baby", "kids", "toddler", "maternity"] },
  { name: "Education", words: ["course", "learning", "education", "students", "tutor"] },
  { name: "Lifestyle", words: ["lifestyle", "home", "wellness", "routine"] },
]

const TONES: { name: string; words: string[] }[] = [
  { name: "Premium and restrained", words: ["luxury", "premium", "crafted", "atelier"] },
  { name: "Direct and practical", words: ["affordable", "simple", "everyday", "easy"] },
  { name: "Playful", words: ["fun", "playful", "bold", "irreverent"] },
  { name: "Clinical", words: ["dermatologist", "clinical", "tested", "lab"] },
]

function findCategory(text: string) {
  const lower = text.toLowerCase()
  let best = ""
  let hits = 0
  for (const category of CATEGORIES) {
    const count = category.words.filter((word) => lower.includes(word)).length
    if (count > hits) {
      hits = count
      best = category.name
    }
  }
  return hits > 0 ? best : ""
}

function findTone(text: string) {
  const lower = text.toLowerCase()
  for (const tone of TONES) {
    if (tone.words.some((word) => lower.includes(word))) return tone.name
  }
  return ""
}

function findPrice(text: string) {
  const match = text.match(/(?:₹|rs\.?|inr|\$|usd)\s?[\d,]+(?:\.\d+)?(?:\s?(?:lakh|lac|k))?/i)
  return match?.[0]?.trim() ?? ""
}

function sentences(text: string) {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 40 && line.length < 280)
}

export function emptyProfile(): BrandProfile {
  const confidenceMap: Record<string, FieldConfidence> = {}
  const profile: BrandProfile = {
    brandName: "",
    product: "",
    category: "",
    valueProposition: "",
    positioning: "",
    targetCustomer: "",
    geographicAvailability: "",
    priceAov: "",
    tone: "",
    differentiators: "",
    benefits: "",
    competitors: "",
    confidence: confidenceMap,
  }
  for (const key of Object.keys(profile)) {
    if (key !== "confidence") confidenceMap[key] = "unavailable"
  }
  return profile
}

export interface BrandSources {
  companyName?: string
  websiteUrl?: string
  pageTitle?: string
  siteName?: string
  metaDescription?: string
  headings?: string[]
  pageText?: string
  documentText?: string
  manualText?: string
}

export function extractBrandProfile(sources: BrandSources): BrandProfile {
  const providedText = [sources.manualText, sources.documentText].filter(Boolean).join("\n")
  const inferredText = [sources.pageTitle, sources.metaDescription, ...(sources.headings ?? []), sources.pageText]
    .filter(Boolean)
    .join("\n")
  const all = `${providedText}\n${inferredText}`
  const profile = emptyProfile()

  const brandFromUser = sources.companyName?.trim() || ""
  const brandFromPage = sources.siteName?.trim() || sources.pageTitle?.split(/[|\-–]/)[0]?.trim() || ""
  profile.brandName = brandFromUser || brandFromPage
  profile.confidence.brandName = brandFromUser ? "provided" : brandFromPage ? "inferred" : "unavailable"

  const heading = sources.headings?.find((line) => line.trim().length > 2) || ""
  const manualFirst = sentences(providedText)[0] || ""
  profile.product = heading || (manualFirst ? manualFirst.slice(0, 140) : "")
  profile.confidence.product = heading && sources.manualText ? "provided" : profile.product ? (sources.manualText || sources.documentText ? "provided" : "inferred") : "unavailable"
  if (!heading && !manualFirst) {
    profile.product = ""
    profile.confidence.product = "unavailable"
  }

  const categoryFromProvided = findCategory(providedText)
  const categoryFromPage = findCategory(inferredText)
  profile.category = categoryFromProvided || categoryFromPage
  profile.confidence.category = categoryFromProvided ? "provided" : categoryFromPage ? "inferred" : "unavailable"

  const proposition = sources.metaDescription?.trim() || sentences(providedText)[0] || ""
  profile.valueProposition = proposition.slice(0, 280)
  profile.confidence.valueProposition = sources.manualText && sentences(providedText)[0]
    ? "provided"
    : proposition
      ? "inferred"
      : "unavailable"

  profile.positioning = profile.category
    ? `${profile.category} offer${profile.brandName ? ` from ${profile.brandName}` : ""}`
    : ""
  profile.confidence.positioning = profile.positioning ? "inferred" : "unavailable"

  const customerMatch = all.match(/for ([a-z0-9 ,'-]{3,60})/i)
  profile.targetCustomer = customerMatch?.[1]?.trim() ?? ""
  profile.confidence.targetCustomer = profile.targetCustomer
    ? providedText.toLowerCase().includes(profile.targetCustomer.toLowerCase())
      ? "provided"
      : "inferred"
    : "unavailable"

  const countries = ["India", "United States", "United Kingdom", "UAE", "Singapore", "Canada", "Australia"]
  const foundCountries = countries.filter((country) => all.toLowerCase().includes(country.toLowerCase()))
  profile.geographicAvailability = foundCountries.join(", ")
  profile.confidence.geographicAvailability = profile.geographicAvailability
    ? providedText && foundCountries.some((country) => providedText.toLowerCase().includes(country.toLowerCase()))
      ? "provided"
      : "inferred"
    : "unavailable"

  const price = findPrice(providedText) || findPrice(inferredText)
  profile.priceAov = price
  profile.confidence.priceAov = price ? (findPrice(providedText) ? "provided" : "inferred") : "unavailable"

  const tone = findTone(providedText) || findTone(inferredText)
  profile.tone = tone
  profile.confidence.tone = tone ? (findTone(providedText) ? "provided" : "inferred") : "unavailable"

  const diffLines = sentences(providedText).filter((line) => /unlike|only |first |instead of|without /i.test(line))
  profile.differentiators = diffLines.slice(0, 3).join("\n")
  profile.confidence.differentiators = profile.differentiators ? "provided" : "unavailable"

  const benefitLines = sentences(providedText).filter(
    (line) => line !== profile.valueProposition && /help|so you|designed to|keeps |reduces |without /i.test(line),
  )
  profile.benefits = benefitLines.slice(0, 3).join("\n")
  profile.confidence.benefits = profile.benefits ? "provided" : "unavailable"

  const competitorLines = sentences(all).filter((line) => /compared with|competitor|alternative to/i.test(line))
  profile.competitors = competitorLines.slice(0, 2).join("\n")
  profile.confidence.competitors = profile.competitors ? (providedText && competitorLines.some((line) => providedText.includes(line)) ? "provided" : "inferred") : "unavailable"

  return profile
}

export function pageExcerpt(html: string) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, " ").trim() ?? ""
  const siteName = html.match(/property=["']og:site_name["'][^>]*content=["']([^"']+)["']/i)?.[1]
    ?? html.match(/content=["']([^"']+)["'][^>]*property=["']og:site_name["']/i)?.[1]
    ?? ""
  const meta =
    html.match(/name=["']description["'][^>]*content=["']([^"']+)["']/i)?.[1]
    ?? html.match(/content=["']([^"']+)["'][^>]*name=["']description["']/i)?.[1]
    ?? ""
  const headings = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)]
    .map((match) => match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 4)
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 5000)
  return { title, siteName, metaDescription: meta.trim(), headings, pageText: text }
}

export function assertPublicHttpUrl(raw: string) {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error("Enter a full website URL, including https://")
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only http and https websites can be read.")
  }
  const host = url.hostname.toLowerCase()
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|169\.254\.)/.test(host)
  ) {
    throw new Error("That address can't be read from here. Paste a public product page or describe the brand instead.")
  }
  return url
}
