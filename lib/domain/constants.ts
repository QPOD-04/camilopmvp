import type { CreatorTier, WorkflowStatus } from "./types"

export const APP_NAME = "Camilot"
export const APP_POSITIONING = "Your AI-powered influencer marketing team."
export const APP_PROMISE = "Tell us what you want to achieve. We'll handle the rest."

export const CREDITS_PER_CREATOR = 10
export const FREE_MONTHLY_CREDITS = 100
export const CYCLE_DAYS = 30
export const PLANNING_INR_PER_USD = 84

export const ADMIN_EMAIL = "admin@cadence.test"
export const ADMIN_PASSWORD = "Cadence-Admin-2026"

export const MIN_PUBLISHED_MATCHES = 6
export const MIN_MATCH_SCORE = 64

export const GOALS: { id: string; label: string; group: string; hint: string }[] = [
  { id: "brand_awareness", label: "Brand awareness", group: "Attention", hint: "Be remembered by the right people" },
  { id: "reach", label: "Reach", group: "Attention", hint: "Put the product in front of more of the market" },
  { id: "product_launch", label: "Product launch", group: "Attention", hint: "Concentrate attention around a release" },
  { id: "pr_buzz", label: "PR / buzz", group: "Attention", hint: "Create talk, not just impressions" },
  { id: "engagement", label: "Engagement", group: "Attention", hint: "Comments, saves, and replies" },
  { id: "community", label: "Community building", group: "Loyalty", hint: "A repeating audience, not a one-off spike" },
  { id: "traffic", label: "Website traffic", group: "Demand", hint: "Clicks to a page you control" },
  { id: "leads", label: "Lead generation", group: "Demand", hint: "Identified prospects" },
  { id: "app_installs", label: "App installs", group: "Demand", hint: "Store visits and installs" },
  { id: "sales", label: "Sales / acquisition", group: "Demand", hint: "Purchases from creator content" },
  { id: "conversions", label: "Conversions", group: "Demand", hint: "A defined action after the view" },
  { id: "ugc", label: "UGC / content generation", group: "Content", hint: "Assets you can reuse" },
  { id: "reviews", label: "Product reviews", group: "Content", hint: "Credible, specific product opinions" },
  { id: "social_proof", label: "Social proof", group: "Content", hint: "Evidence that real people use it" },
  { id: "affiliate", label: "Affiliate / creator-led sales", group: "Demand", hint: "Creators who can sell, not only feature" },
  { id: "retention", label: "Retention / repeat purchase", group: "Loyalty", hint: "Bring existing buyers back" },
  { id: "event", label: "Event / launch promotion", group: "Attention", hint: "A date-bound moment" },
  { id: "other", label: "Other", group: "Attention", hint: "Describe success in your own words" },
]

export const AGE_RANGES = ["13-17", "18-24", "25-34", "35-44", "45-54", "55+"]

export const GENDERS = ["Women", "Men", "All genders", "No preference"]

export const LANGUAGES = [
  "English",
  "Hindi",
  "Tamil",
  "Telugu",
  "Bengali",
  "Marathi",
  "Spanish",
  "Arabic",
  "French",
  "German",
]

export const COUNTRIES = [
  "India",
  "United States",
  "United Kingdom",
  "United Arab Emirates",
  "Singapore",
  "Canada",
  "Australia",
  "Germany",
  "France",
  "Indonesia",
]

export const INTERESTS = [
  "Beauty",
  "Fashion",
  "Fitness",
  "Food",
  "Tech",
  "Gaming",
  "Finance",
  "Travel",
  "Lifestyle",
  "Parenting",
  "Education",
]

export const AUDIENCE_TYPES = [
  "Gen Z",
  "Millennials",
  "Parents",
  "Professionals",
  "Students",
  "Founders",
  "Hobbyists",
]

export const WORKFLOW_STATUSES: { id: WorkflowStatus; label: string }[] = [
  { id: "shortlisted", label: "Shortlisted" },
  { id: "ready_to_contact", label: "Ready to contact" },
  { id: "contacted", label: "Contacted" },
  { id: "negotiating", label: "Negotiating" },
  { id: "confirmed", label: "Confirmed" },
  { id: "content_pending", label: "Content pending" },
  { id: "content_submitted", label: "Content submitted" },
  { id: "approved", label: "Approved" },
  { id: "published", label: "Published" },
]

export const TIER_FOLLOWERS: Record<CreatorTier, string> = {
  nano: "Under 10K",
  micro: "10K–100K",
  mid: "100K–500K",
  macro: "500K–2M",
  mega: "2M+",
}

export const TIER_LABEL: Record<CreatorTier, string> = {
  nano: "Nano",
  micro: "Micro",
  mid: "Mid-tier",
  macro: "Macro",
  mega: "Mega",
}

export const ADJACENT_NICHES: Record<string, string[]> = {
  Beauty: ["Fashion", "Lifestyle"],
  Fashion: ["Beauty", "Lifestyle"],
  Fitness: ["Food", "Lifestyle"],
  Food: ["Lifestyle", "Travel"],
  Tech: ["Gaming", "Education"],
  Gaming: ["Tech", "Lifestyle"],
  Finance: ["Education", "Lifestyle"],
  Travel: ["Lifestyle", "Food"],
  Lifestyle: ["Fashion", "Travel", "Beauty"],
  Parenting: ["Lifestyle", "Education"],
  Education: ["Finance", "Tech"],
}

export function goalLabel(id: string) {
  return GOALS.find((goal) => goal.id === id)?.label ?? id
}

export function tierForFollowers(followers: number): CreatorTier {
  if (followers < 10_000) return "nano"
  if (followers < 100_000) return "micro"
  if (followers < 500_000) return "mid"
  if (followers < 2_000_000) return "macro"
  return "mega"
}
