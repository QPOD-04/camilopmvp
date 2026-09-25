const HTTP_SCHEME = /^https?:\/\//i

// Dashboards render credentials as dots. Pasting that mask into a deployment gives a
// string with the right length and no usable content, so it is worth detecting by name.
const MASKED = /^[\u2022\u00b7*.\u25cf\u2219]+$/

/**
 * Public configuration for the connected Supabase project.
 *
 * The project URL and the publishable key are not secrets: Supabase inlines both into
 * every browser bundle, and row-level security rather than secrecy is what protects the
 * data. Keeping them here means a deployment works without hand-entered variables. A
 * valid NEXT_PUBLIC_SUPABASE_* value still wins, so another project can be pointed at.
 *
 * The service role key is a real secret and is only ever read from the environment.
 */
const PROJECT = {
  url: "https://ygefoklymcttjazftmkq.supabase.co",
  publishableKey: "sb_publishable_hfvXs7XQaiqwJguMDgp7Aw_Q7YZcGSk",
} as const

const reported = new Set<string>()

function rejectValue(name: string, value: string, reason: string) {
  if (reported.has(name)) return
  reported.add(name)
  const shown = MASKED.test(value)
    ? `${value.length} masked characters, so the value was copied from a dashboard instead of revealed`
    : JSON.stringify(value)
  // A warning rather than an error: the fallback below keeps the app working, so this
  // reports a deployment variable worth fixing instead of a failure.
  console.warn(`${name} ${reason} — received ${shown}. Using the project config committed in lib/supabase/env.ts.`)
}

export function supabaseUrl() {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  if (!raw) return PROJECT.url
  if (MASKED.test(raw)) {
    rejectValue("NEXT_PUBLIC_SUPABASE_URL", raw, "is not a URL")
    return PROJECT.url
  }
  if (!HTTP_SCHEME.test(raw)) {
    rejectValue("NEXT_PUBLIC_SUPABASE_URL", raw, "must be the full project URL starting with https://")
    return PROJECT.url
  }
  return raw
}

export function supabasePublishableKey() {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!raw) return PROJECT.publishableKey
  if (MASKED.test(raw)) {
    rejectValue("NEXT_PUBLIC_SUPABASE_ANON_KEY", raw, "is not a key")
    return PROJECT.publishableKey
  }
  return raw
}

export function supabasePublicEnv() {
  return { url: supabaseUrl(), key: supabasePublishableKey() }
}

/**
 * Always true now that the project config above is committed. Kept so the callers that
 * branch on it still compile, and so their no-Supabase fallbacks remain as safety nets.
 */
export function supabaseConfigured() {
  return true
}
