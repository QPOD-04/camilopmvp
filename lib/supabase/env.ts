const HTTP_SCHEME = /^https?:\/\//i

let reported = false

export function supabaseUrl() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  if (!url) return null
  // createClient throws on a scheme-less value. Reading it through here keeps a
  // misconfigured deployment from turning every route into a 500.
  if (!HTTP_SCHEME.test(url)) {
    if (!reported) {
      reported = true
      console.error(
        `NEXT_PUBLIC_SUPABASE_URL must be the full project URL starting with https:// — received ${JSON.stringify(url)}. Supabase is treated as unconfigured until it is corrected.`,
      )
    }
    return null
  }
  return url
}

export function supabasePublicEnv() {
  const url = supabaseUrl()
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!url || !key) return null
  return { url, key }
}

export function supabaseConfigured() {
  return supabasePublicEnv() !== null
}
