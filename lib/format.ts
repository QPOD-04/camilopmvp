import type { Currency, Platform } from "./domain/types"

export function formatFollowers(value: number) {
  if (value >= 1_000_000) {
    const n = value / 1_000_000
    return `${n >= 10 ? n.toFixed(0) : n.toFixed(1).replace(/\.0$/, "")}M`
  }
  if (value >= 1_000) {
    const n = value / 1_000
    return `${n >= 100 ? n.toFixed(0) : n.toFixed(n >= 10 ? 0 : 1).replace(/\.0$/, "")}K`
  }
  return String(value)
}

export function formatPercent(value: number, digits = 1) {
  return `${value.toFixed(digits)}%`
}

export function formatMoney(amount: number, currency: Currency) {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDate(iso: string) {
  if (!iso) return "—"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date)
}

export function formatDateTime(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function platformLabel(platform: Platform | string) {
  if (platform === "instagram") return "Instagram"
  if (platform === "youtube") return "YouTube"
  if (platform === "tiktok") return "TikTok"
  return platform
}

export function daysUntil(iso: string, now = new Date()) {
  const end = new Date(iso).getTime()
  return Math.max(0, Math.ceil((end - now.getTime()) / 86_400_000))
}

export function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}
