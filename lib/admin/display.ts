/**
 * Display helpers for the admin panel.
 *
 * The creator database is deliberately sparse: a creator may be imported with a name and one
 * channel and enriched later. Every optional value therefore has to render as an unavailable
 * marker rather than as blank, undefined, null or "N/A". These helpers are the single place
 * that decision is made, so a screen cannot accidentally print "null".
 *
 * Nothing here writes the marker back into data. It is presentation only; the database keeps
 * NULL, and numeric and date columns are never given a placeholder string.
 */

export const NO_VALUE = "--"
export const NO_DATA_YET = "No data yet"

export function showText(value: string | null | undefined): string {
  if (value === null || value === undefined) return NO_VALUE
  const trimmed = String(value).trim()
  return trimmed === "" ? NO_VALUE : trimmed
}

export function showList(values: string[] | null | undefined, separator = " · "): string {
  if (!values?.length) return NO_VALUE
  const cleaned = values.map((value) => value.trim()).filter(Boolean)
  return cleaned.length ? cleaned.join(separator) : NO_VALUE
}

export function showNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return NO_VALUE
  return new Intl.NumberFormat("en-IN").format(value)
}

/** Compact follower style: 210K, 1.2M. Zero is a real value and is shown as 0. */
export function showCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return NO_VALUE
  if (value >= 10_000_000) return `${(value / 10_000_000).toFixed(1).replace(/\.0$/, "")}Cr`
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1).replace(/\.0$/, "")}K`
  return String(value)
}

export function showPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return NO_VALUE
  return `${value.toFixed(digits).replace(/\.0$/, "")}%`
}

export function showMoney(value: number | null | undefined, currency = "INR"): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return NO_VALUE
  const symbol = currency === "INR" ? "₹" : currency === "USD" ? "$" : `${currency} `
  if (value >= 100_000) return `${symbol}${(value / 100_000).toFixed(value % 100_000 === 0 ? 0 : 1)}L`
  if (value >= 1_000) return `${symbol}${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}K`
  return `${symbol}${value}`
}

export function showDays(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return NO_VALUE
  return value === 1 ? "1 day" : `${value} days`
}

/** Tri-state: a boolean that was never recorded is unavailable, not false. */
export function showBoolean(value: boolean | null | undefined, yes = "Yes", no = "No"): string {
  if (value === null || value === undefined) return NO_VALUE
  return value ? yes : no
}

export function showDate(value: string | null | undefined): string {
  if (!value) return NO_VALUE
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return NO_VALUE
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

export function showDateTime(value: string | null | undefined): string {
  if (!value) return NO_VALUE
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return NO_VALUE
  return `${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}, ${date.toLocaleTimeString(
    "en-GB",
    { hour: "2-digit", minute: "2-digit" }
  )}`
}

/**
 * For metrics whose backing system is not built yet. Returning the marker keeps the shape of
 * the dashboard honest instead of printing a zero that reads as a measurement.
 */
export function pendingMetric(): string {
  return NO_VALUE
}
