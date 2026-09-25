/**
 * The creator CSV contract: column names, grouping, and the downloadable template.
 *
 * Every column except full_name and one complete social platform is optional. A creator
 * is never discarded for missing optional data, so the template exists to describe the
 * whole surface rather than to demand it.
 */

export type CsvFieldKind = "text" | "number" | "percent" | "currency" | "boolean" | "date" | "list"

export type CsvField = {
  column: string
  kind: CsvFieldKind
  label: string
  note?: string
}

export type CsvGroup = {
  id: string
  title: string
  fields: CsvField[]
}

export const CSV_GROUPS: CsvGroup[] = [
  {
    id: "identity",
    title: "Identity",
    fields: [
      { column: "creator_code", kind: "text", label: "Creator code", note: "Leave blank for new creators. Camilot assigns one." },
      { column: "full_name", kind: "text", label: "Full name", note: "Required." },
      { column: "email", kind: "text", label: "Email", note: "Internal only. Never shown to brands." },
      { column: "phone", kind: "text", label: "Phone", note: "Internal only." },
      { column: "gender", kind: "text", label: "Gender" },
      { column: "date_of_birth", kind: "date", label: "Date of birth", note: "YYYY-MM-DD" },
      { column: "city", kind: "text", label: "City" },
      { column: "state", kind: "text", label: "State" },
      { column: "country", kind: "text", label: "Country" },
      { column: "languages", kind: "list", label: "Languages", note: "Separate with | or ;" },
      { column: "bio", kind: "text", label: "Bio" },
      { column: "creator_type", kind: "text", label: "Creator type" },
    ],
  },
  {
    id: "instagram",
    title: "Instagram",
    fields: [
      { column: "instagram_channel_name", kind: "text", label: "Channel name", note: "Needs a URL alongside it." },
      { column: "instagram_url", kind: "text", label: "URL", note: "Needs a channel name alongside it." },
      { column: "instagram_followers", kind: "number", label: "Followers", note: "125K and 1,25,000 both work." },
      { column: "instagram_avg_views", kind: "number", label: "Average views" },
      { column: "instagram_avg_likes", kind: "number", label: "Average likes" },
      { column: "instagram_engagement_rate", kind: "percent", label: "Engagement rate", note: "4.6% or 4.6" },
    ],
  },
  {
    id: "youtube",
    title: "YouTube",
    fields: [
      { column: "youtube_channel_name", kind: "text", label: "Channel name" },
      { column: "youtube_url", kind: "text", label: "URL" },
      { column: "youtube_subscribers", kind: "number", label: "Subscribers" },
      { column: "youtube_avg_views", kind: "number", label: "Average views" },
      { column: "youtube_avg_likes", kind: "number", label: "Average likes" },
      { column: "youtube_engagement_rate", kind: "percent", label: "Engagement rate" },
    ],
  },
  {
    id: "tiktok",
    title: "TikTok",
    fields: [
      { column: "tiktok_channel_name", kind: "text", label: "Channel name" },
      { column: "tiktok_url", kind: "text", label: "URL" },
      { column: "tiktok_followers", kind: "number", label: "Followers" },
      { column: "tiktok_avg_views", kind: "number", label: "Average views" },
      { column: "tiktok_avg_likes", kind: "number", label: "Average likes" },
      { column: "tiktok_engagement_rate", kind: "percent", label: "Engagement rate" },
    ],
  },
  {
    id: "audience",
    title: "Audience",
    fields: [
      { column: "audience_gender_male_pct", kind: "percent", label: "Male %" },
      { column: "audience_gender_female_pct", kind: "percent", label: "Female %" },
      { column: "audience_age_13_17_pct", kind: "percent", label: "Age 13–17 %" },
      { column: "audience_age_18_24_pct", kind: "percent", label: "Age 18–24 %" },
      { column: "audience_age_25_34_pct", kind: "percent", label: "Age 25–34 %" },
      { column: "audience_age_35_44_pct", kind: "percent", label: "Age 35–44 %" },
      { column: "audience_age_45_plus_pct", kind: "percent", label: "Age 45+ %" },
      { column: "audience_top_cities", kind: "list", label: "Top cities" },
      { column: "audience_top_states", kind: "list", label: "Top states" },
      { column: "audience_top_countries", kind: "list", label: "Top countries" },
      { column: "audience_languages", kind: "list", label: "Audience languages" },
      { column: "audience_interests", kind: "list", label: "Audience interests" },
    ],
  },
  {
    id: "content",
    title: "Content",
    fields: [
      { column: "primary_category", kind: "text", label: "Primary category" },
      { column: "secondary_categories", kind: "list", label: "Secondary categories" },
      { column: "content_types", kind: "list", label: "Content types" },
      { column: "niche", kind: "text", label: "Niche" },
    ],
  },
  {
    id: "commercials",
    title: "Commercials",
    fields: [
      { column: "reel_rate", kind: "currency", label: "Reel rate", note: "₹25,000 and 25000 both work." },
      { column: "story_rate", kind: "currency", label: "Story rate" },
      { column: "post_rate", kind: "currency", label: "Post rate" },
      { column: "youtube_video_rate", kind: "currency", label: "YouTube video rate" },
      { column: "youtube_short_rate", kind: "currency", label: "YouTube short rate" },
      { column: "bundle_rate", kind: "currency", label: "Bundle rate" },
      { column: "affiliate_commission_preference", kind: "text", label: "Affiliate commission preference" },
    ],
  },
  {
    id: "availability",
    title: "Availability",
    fields: [
      { column: "turnaround_days", kind: "number", label: "Turnaround days" },
      { column: "available_for_brand_deals", kind: "boolean", label: "Available for brand deals", note: "yes/no, true/false, 1/0" },
      { column: "available_for_affiliate", kind: "boolean", label: "Available for affiliate" },
      { column: "available_for_clipping", kind: "boolean", label: "Available for clipping" },
    ],
  },
  {
    id: "internal",
    title: "Internal",
    fields: [
      { column: "source", kind: "text", label: "Source" },
      { column: "relationship_owner", kind: "text", label: "Relationship owner" },
      { column: "creator_status", kind: "text", label: "Creator status", note: "active or archived" },
      { column: "verification_status", kind: "text", label: "Verification status", note: "unverified, pending, verified, rejected" },
      { column: "internal_notes", kind: "text", label: "Internal notes" },
      { column: "internal_rating", kind: "number", label: "Internal rating", note: "0–5" },
      { column: "blacklisted", kind: "boolean", label: "Blacklisted" },
      { column: "blacklist_reason", kind: "text", label: "Blacklist reason" },
    ],
  },
]

export const CSV_COLUMNS: string[] = CSV_GROUPS.flatMap((group) => group.fields.map((field) => field.column))

export const CSV_FIELD_BY_COLUMN = new Map<string, CsvField>(
  CSV_GROUPS.flatMap((group) => group.fields.map((field) => [field.column, field] as const))
)

export const SUPPORTED_PLATFORMS = ["instagram", "youtube", "tiktok"] as const
export type SupportedPlatform = (typeof SUPPORTED_PLATFORMS)[number]

/** Follower counts are named differently per platform, so the column is looked up. */
export const PLATFORM_COLUMNS: Record<
  SupportedPlatform,
  { channel: string; url: string; followers: string; views: string; likes: string; engagement: string; label: string }
> = {
  instagram: {
    label: "Instagram",
    channel: "instagram_channel_name",
    url: "instagram_url",
    followers: "instagram_followers",
    views: "instagram_avg_views",
    likes: "instagram_avg_likes",
    engagement: "instagram_engagement_rate",
  },
  youtube: {
    label: "YouTube",
    channel: "youtube_channel_name",
    url: "youtube_url",
    followers: "youtube_subscribers",
    views: "youtube_avg_views",
    likes: "youtube_avg_likes",
    engagement: "youtube_engagement_rate",
  },
  tiktok: {
    label: "TikTok",
    channel: "tiktok_channel_name",
    url: "tiktok_url",
    followers: "tiktok_followers",
    views: "tiktok_avg_views",
    likes: "tiktok_avg_likes",
    engagement: "tiktok_engagement_rate",
  },
}

function csvCell(value: string) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/**
 * Two example rows that both satisfy the minimum: the first is a fully enriched
 * multi-platform creator, the second carries only a name and one Instagram channel to show
 * that the rest may be left blank.
 */
const TEMPLATE_EXAMPLES: Record<string, string>[] = [
  {
    full_name: "Ananya Sharma",
    email: "ananya@example.com",
    phone: "+91 90000 00001",
    gender: "Female",
    date_of_birth: "1996-04-18",
    city: "Mumbai",
    state: "Maharashtra",
    country: "India",
    languages: "English|Hindi",
    bio: "Skincare routines, honest reviews, and SPF explainers.",
    creator_type: "Reviewer",
    instagram_channel_name: "@ananyasharma",
    instagram_url: "https://instagram.com/ananyasharma",
    instagram_followers: "210K",
    instagram_avg_views: "48000",
    instagram_avg_likes: "9200",
    instagram_engagement_rate: "4.8%",
    youtube_channel_name: "Ananya Sharma",
    youtube_url: "https://youtube.com/@ananyasharma",
    youtube_subscribers: "62000",
    youtube_avg_views: "21000",
    youtube_engagement_rate: "3.1%",
    audience_gender_male_pct: "28",
    audience_gender_female_pct: "72",
    audience_age_18_24_pct: "34",
    audience_age_25_34_pct: "41",
    audience_top_cities: "Mumbai|Pune|Delhi",
    audience_top_states: "Maharashtra|Delhi",
    audience_top_countries: "India|United Arab Emirates",
    audience_languages: "English|Hindi",
    audience_interests: "Skincare|Wellness",
    primary_category: "Beauty",
    secondary_categories: "Skincare|Wellness",
    content_types: "Reel|Story",
    niche: "Skincare",
    reel_rate: "₹25,000",
    story_rate: "8000",
    post_rate: "18000",
    youtube_video_rate: "60000",
    bundle_rate: "85000",
    affiliate_commission_preference: "12% of net sales",
    turnaround_days: "3",
    available_for_brand_deals: "yes",
    available_for_affiliate: "yes",
    available_for_clipping: "no",
    source: "Inbound application",
    relationship_owner: "Priya N",
    creator_status: "active",
    verification_status: "verified",
    internal_notes: "Replies quickly. Prefers scripts a week ahead.",
    internal_rating: "4.5",
    blacklisted: "no",
  },
  {
    full_name: "Rahul Mehta",
    instagram_channel_name: "@rahulmehta",
    instagram_url: "https://instagram.com/rahulmehta",
  },
]

export const CREATOR_CSV_TEMPLATE = [
  CSV_COLUMNS.join(","),
  ...TEMPLATE_EXAMPLES.map((example) => CSV_COLUMNS.map((column) => csvCell(example[column] ?? "")).join(",")),
  "",
].join("\n")

export const CSV_TEMPLATE_FILENAME = "camilot-creator-template.csv"
