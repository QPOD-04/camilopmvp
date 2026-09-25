/**
 * CSV parsing, safe normalisation, and the validation rules for a creator row.
 *
 * Two principles run through this file.
 *
 * Only two things are mandatory to create a creator: a name, and at least one platform
 * carrying BOTH a channel name and a URL. Everything else may be absent, and absence is
 * recorded as null rather than invented. Nothing here ever substitutes a default for a value
 * the operator did not supply, so a missing follower count stays missing instead of becoming
 * zero. A row with a name but no usable platform is passed to the planner rather than
 * rejected here, because it may still be enriching a creator that already exists.
 *
 * Normalisation is limited to representations of the same value: "125K" and "1,25,000" are
 * both 125000, "4.6%" is 4.6, "₹25,000" is 25000. It never repairs or guesses content.
 */

import { PLATFORM_COLUMNS, SUPPORTED_PLATFORMS, type SupportedPlatform } from "@/lib/creators/import-schema"

export type RawRow = {
  rowNumber: number
  cells: Record<string, string>
}

export type ParsedPlatform = {
  platform: SupportedPlatform
  channelName: string
  url: string
  followers: number | null
  averageViews: number | null
  averageLikes: number | null
  engagementRate: number | null
}

export type ParsedCreator = {
  rowNumber: number
  creatorCode: string | null
  fullName: string
  /**
   * True when the row carries no complete social platform. Such a row cannot create a
   * creator, but it can still enrich one that already exists, so the decision to reject it
   * belongs to the planner, which can see the database. See parseCreatorCsv.
   */
  requiresExistingMatch: boolean
  /** Why no platform was usable, phrased for the operator. Set alongside requiresExistingMatch. */
  platformProblem: string | null
  /** The original line, kept so the planner can put a late rejection into the error CSV. */
  cells: Record<string, string>
  email: string | null
  phone: string | null
  gender: string | null
  dateOfBirth: string | null
  city: string | null
  state: string | null
  country: string | null
  languages: string[]
  bio: string | null
  creatorType: string | null
  platforms: ParsedPlatform[]
  audience: {
    genderMalePct: number | null
    genderFemalePct: number | null
    age13to17Pct: number | null
    age18to24Pct: number | null
    age25to34Pct: number | null
    age35to44Pct: number | null
    age45PlusPct: number | null
    topCities: string[]
    topStates: string[]
    topCountries: string[]
    languages: string[]
    interests: string[]
  }
  primaryCategory: string | null
  secondaryCategories: string[]
  contentTypes: string[]
  niche: string | null
  rates: {
    reelRate: number | null
    storyRate: number | null
    postRate: number | null
    youtubeVideoRate: number | null
    youtubeShortRate: number | null
    bundleRate: number | null
    affiliateCommissionPreference: string | null
  }
  availability: {
    turnaroundDays: number | null
    availableForBrandDeals: boolean | null
    availableForAffiliate: boolean | null
    availableForClipping: boolean | null
  }
  internal: {
    source: string | null
    relationshipOwner: string | null
    creatorStatus: "active" | "archived" | null
    verificationStatus: "unverified" | "pending" | "verified" | "rejected" | null
    internalNotes: string | null
    internalRating: number | null
    blacklisted: boolean | null
    blacklistReason: string | null
  }
}

export type RowIssue = {
  rowNumber: number
  creatorName: string | null
  problem: string
  cells: Record<string, string>
}

export type ParseResult = {
  headers: string[]
  unknownColumns: string[]
  missingRequiredColumns: string[]
  valid: ParsedCreator[]
  issues: RowIssue[]
  totalRows: number
  fatal: string | null
}

/** RFC 4180 style reader: quoted fields, "" escapes, CRLF, and a stripped BOM. */
export function parseCsvTable(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "")
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  let index = 0

  const endField = () => {
    row.push(field)
    field = ""
  }
  const endRow = () => {
    endField()
    // A trailing newline produces one empty field, which is not a row.
    if (!(row.length === 1 && row[0].trim() === "")) rows.push(row)
    row = []
  }

  while (index < text.length) {
    const char = text[index]
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"'
          index += 2
          continue
        }
        quoted = false
        index += 1
        continue
      }
      field += char
      index += 1
      continue
    }
    if (char === '"') {
      quoted = true
      index += 1
      continue
    }
    if (char === ",") {
      endField()
      index += 1
      continue
    }
    if (char === "\r") {
      index += 1
      continue
    }
    if (char === "\n") {
      endRow()
      index += 1
      continue
    }
    field += char
    index += 1
  }
  if (field !== "" || row.length) endRow()
  return rows
}

function text(value: string | undefined): string | null {
  const trimmed = (value ?? "").trim()
  return trimmed === "" ? null : trimmed
}

const MULTIPLIERS: Record<string, number> = { k: 1_000, m: 1_000_000, b: 1_000_000_000, l: 100_000, cr: 10_000_000 }

/**
 * Numbers arrive as "125K", "1,25,000", "₹25,000", "12.5 M" or "4.6%". Separators and
 * currency symbols are dropped and a trailing magnitude suffix is applied. Anything that
 * still does not read as a number returns null rather than 0, so it stays "unavailable".
 */
export function normaliseNumber(value: string | undefined): number | null {
  const raw = text(value)
  if (raw === null) return null
  const cleaned = raw
    .replace(/[\s,_]/g, "")
    .replace(/[₹$€£¥]/g, "")
    .replace(/%$/, "")
    .toLowerCase()
  if (cleaned === "" || cleaned === "-" || cleaned === "--" || cleaned === "n/a" || cleaned === "na") return null
  const match = cleaned.match(/^(-?\d*\.?\d+)(cr|[kmbl])?$/)
  if (!match) return null
  const base = Number(match[1])
  if (!Number.isFinite(base)) return null
  const factor = match[2] ? (MULTIPLIERS[match[2]] ?? 1) : 1
  return base * factor
}

/** Percentages may be written "4.6%", "4.6" or "0.046" is NOT assumed — only the suffix is stripped. */
export function normalisePercent(value: string | undefined): number | null {
  return normaliseNumber(value)
}

const TRUTHY = new Set(["true", "yes", "y", "1", "available"])
const FALSY = new Set(["false", "no", "n", "0", "unavailable"])

export function normaliseBoolean(value: string | undefined): boolean | null {
  const raw = text(value)?.toLowerCase()
  if (raw === undefined || raw === null) return null
  if (TRUTHY.has(raw)) return true
  if (FALSY.has(raw)) return false
  return null
}

/** Multi-values may use |, ; or a comma inside a quoted field. */
export function normaliseList(value: string | undefined): string[] {
  const raw = text(value)
  if (raw === null) return []
  return raw
    .split(/[|;,]/)
    .map((part) => part.trim())
    .filter(Boolean)
}

export function normaliseDate(value: string | undefined): string | null {
  const raw = text(value)
  if (raw === null) return null
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (iso) return raw
  const dmy = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  if (dmy) {
    const [, d, m, y] = dmy
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`
  }
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString().slice(0, 10)
}

/** Handles are compared without the @ and without case, so "@Ananya" matches "ananya". */
export function normaliseHandle(value: string): string {
  return value.trim().replace(/^@+/, "").toLowerCase()
}

function looksLikeUrl(value: string) {
  return /^(https?:\/\/|www\.)\S+\.\S+/i.test(value) || /^[\w-]+\.[a-z]{2,}\/\S*/i.test(value)
}

function status(value: string | undefined): "active" | "archived" | null {
  const raw = text(value)?.toLowerCase()
  if (raw === "active") return "active"
  if (raw === "archived" || raw === "inactive") return "archived"
  return null
}

function verification(value: string | undefined): ParsedCreator["internal"]["verificationStatus"] {
  const raw = text(value)?.toLowerCase()
  if (raw === "verified" || raw === "pending" || raw === "rejected" || raw === "unverified") return raw
  return null
}

/**
 * Reads one platform block. Returns the platform when both halves are present, the specific
 * problem when exactly one half is present, and null when the block is simply unused.
 */
function readPlatform(
  cells: Record<string, string>,
  platform: SupportedPlatform
): { platform: ParsedPlatform } | { problem: string } | null {
  const columns = PLATFORM_COLUMNS[platform]
  const channelName = text(cells[columns.channel])
  const url = text(cells[columns.url])
  if (!channelName && !url) return null
  if (channelName && !url) return { problem: `${columns.label} URL missing` }
  if (!channelName && url) return { problem: `${columns.label} channel name missing` }
  if (url && !looksLikeUrl(url)) return { problem: `${columns.label} URL is not a valid URL` }
  return {
    platform: {
      platform,
      channelName: channelName as string,
      url: url as string,
      followers: normaliseNumber(cells[columns.followers]),
      averageViews: normaliseNumber(cells[columns.views]),
      averageLikes: normaliseNumber(cells[columns.likes]),
      engagementRate: normalisePercent(cells[columns.engagement]),
    },
  }
}

export function parseCreatorCsv(input: string): ParseResult {
  const table = parseCsvTable(input)
  if (!table.length) {
    return {
      headers: [],
      unknownColumns: [],
      missingRequiredColumns: [],
      valid: [],
      issues: [],
      totalRows: 0,
      fatal: "That file has no rows. Start from the Camilot template.",
    }
  }

  const headers = table[0].map((header) => header.trim().toLowerCase().replace(/\s+/g, "_"))
  const dataRows = table.slice(1)
  if (!dataRows.length) {
    return {
      headers,
      unknownColumns: [],
      missingRequiredColumns: [],
      valid: [],
      issues: [],
      totalRows: 0,
      fatal: "That file has a header row but no creators beneath it.",
    }
  }

  const known = new Set<string>([
    ...Object.values(PLATFORM_COLUMNS).flatMap((columns) => [
      columns.channel,
      columns.url,
      columns.followers,
      columns.views,
      columns.likes,
      columns.engagement,
    ]),
  ])
  for (const column of KNOWN_SIMPLE_COLUMNS) known.add(column)
  const unknownColumns = headers.filter((header) => header !== "" && !known.has(header))
  const missingRequiredColumns = headers.includes("full_name") ? [] : ["full_name"]

  const valid: ParsedCreator[] = []
  const issues: RowIssue[] = []

  dataRows.forEach((cellValues, index) => {
    // +2 puts the number in the operator's spreadsheet terms: header is line 1.
    const rowNumber = index + 2
    const cells: Record<string, string> = {}
    headers.forEach((header, position) => {
      if (header) cells[header] = cellValues[position] ?? ""
    })

    const fullName = text(cells.full_name)
    const platforms: ParsedPlatform[] = []
    const platformProblems: string[] = []
    for (const platform of SUPPORTED_PLATFORMS) {
      const read = readPlatform(cells, platform)
      if (!read) continue
      if ("problem" in read) platformProblems.push(read.problem)
      else platforms.push(read.platform)
    }

    if (!fullName) {
      issues.push({ rowNumber, creatorName: null, problem: "Missing creator name", cells })
      return
    }
    // A row with no usable platform is carried forward rather than rejected here. A new
    // creator does need a reachable channel, but an enrichment sheet that addresses an
    // existing creator by code or email — adding rates or audience data, say — should not
    // have to restate channel details it is not changing. Only the planner can tell the two
    // apart, because only it can look the creator up.
    const requiresExistingMatch = platforms.length === 0
    const platformProblem = requiresExistingMatch
      ? platformProblems.length
        ? platformProblems.join("; ")
        : "No social platform has both a channel name and a URL"
      : null

    // A creator with one good platform is kept even if another block is half filled; the
    // half-filled block is reported so the operator can correct it, but nothing is lost.
    if (platforms.length && platformProblems.length) {
      issues.push({
        rowNumber,
        creatorName: fullName,
        problem: `Imported without one platform — ${platformProblems.join("; ")}`,
        cells,
      })
    }

    valid.push({
      rowNumber,
      creatorCode: text(cells.creator_code),
      fullName,
      requiresExistingMatch,
      platformProblem,
      cells,
      email: text(cells.email),
      phone: text(cells.phone),
      gender: text(cells.gender),
      dateOfBirth: normaliseDate(cells.date_of_birth),
      city: text(cells.city),
      state: text(cells.state),
      country: text(cells.country),
      languages: normaliseList(cells.languages),
      bio: text(cells.bio),
      creatorType: text(cells.creator_type),
      platforms,
      audience: {
        genderMalePct: normalisePercent(cells.audience_gender_male_pct),
        genderFemalePct: normalisePercent(cells.audience_gender_female_pct),
        age13to17Pct: normalisePercent(cells.audience_age_13_17_pct),
        age18to24Pct: normalisePercent(cells.audience_age_18_24_pct),
        age25to34Pct: normalisePercent(cells.audience_age_25_34_pct),
        age35to44Pct: normalisePercent(cells.audience_age_35_44_pct),
        age45PlusPct: normalisePercent(cells.audience_age_45_plus_pct),
        topCities: normaliseList(cells.audience_top_cities),
        topStates: normaliseList(cells.audience_top_states),
        topCountries: normaliseList(cells.audience_top_countries),
        languages: normaliseList(cells.audience_languages),
        interests: normaliseList(cells.audience_interests),
      },
      primaryCategory: text(cells.primary_category),
      secondaryCategories: normaliseList(cells.secondary_categories),
      contentTypes: normaliseList(cells.content_types),
      niche: text(cells.niche),
      rates: {
        reelRate: normaliseNumber(cells.reel_rate),
        storyRate: normaliseNumber(cells.story_rate),
        postRate: normaliseNumber(cells.post_rate),
        youtubeVideoRate: normaliseNumber(cells.youtube_video_rate),
        youtubeShortRate: normaliseNumber(cells.youtube_short_rate),
        bundleRate: normaliseNumber(cells.bundle_rate),
        affiliateCommissionPreference: text(cells.affiliate_commission_preference),
      },
      availability: {
        turnaroundDays: normaliseNumber(cells.turnaround_days),
        availableForBrandDeals: normaliseBoolean(cells.available_for_brand_deals),
        availableForAffiliate: normaliseBoolean(cells.available_for_affiliate),
        availableForClipping: normaliseBoolean(cells.available_for_clipping),
      },
      internal: {
        source: text(cells.source),
        relationshipOwner: text(cells.relationship_owner),
        creatorStatus: status(cells.creator_status),
        verificationStatus: verification(cells.verification_status),
        internalNotes: text(cells.internal_notes),
        internalRating: normaliseNumber(cells.internal_rating),
        blacklisted: normaliseBoolean(cells.blacklisted),
        blacklistReason: text(cells.blacklist_reason),
      },
    })
  })

  return {
    headers,
    unknownColumns,
    missingRequiredColumns,
    valid,
    issues,
    totalRows: dataRows.length,
    fatal: null,
  }
}

const KNOWN_SIMPLE_COLUMNS = [
  "creator_code",
  "full_name",
  "email",
  "phone",
  "gender",
  "date_of_birth",
  "city",
  "state",
  "country",
  "languages",
  "bio",
  "creator_type",
  "audience_gender_male_pct",
  "audience_gender_female_pct",
  "audience_age_13_17_pct",
  "audience_age_18_24_pct",
  "audience_age_25_34_pct",
  "audience_age_35_44_pct",
  "audience_age_45_plus_pct",
  "audience_top_cities",
  "audience_top_states",
  "audience_top_countries",
  "audience_languages",
  "audience_interests",
  "primary_category",
  "secondary_categories",
  "content_types",
  "niche",
  "reel_rate",
  "story_rate",
  "post_rate",
  "youtube_video_rate",
  "youtube_short_rate",
  "bundle_rate",
  "affiliate_commission_preference",
  "turnaround_days",
  "available_for_brand_deals",
  "available_for_affiliate",
  "available_for_clipping",
  "source",
  "relationship_owner",
  "creator_status",
  "verification_status",
  "internal_notes",
  "internal_rating",
  "blacklisted",
  "blacklist_reason",
]

/** Rebuilds the operator's original row and appends the reason, for the error CSV. */
export function buildErrorCsv(headers: string[], issues: RowIssue[]): string {
  const columns = headers.filter(Boolean)
  const head = ["row_number", ...columns, "problem"]
  const cell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
  const lines = [head.map(cell).join(",")]
  for (const issue of issues) {
    lines.push(
      [String(issue.rowNumber), ...columns.map((column) => issue.cells[column] ?? ""), issue.problem]
        .map(cell)
        .join(",")
    )
  }
  return `${lines.join("\n")}\n`
}
