"use client"

import { useEffect, useState } from "react"
import { createSupabaseBrowser } from "@/lib/supabase/browser"

export default function AuthCallbackPage() {
  const [error, setError] = useState("")

  useEffect(() => {
    const supabase = createSupabaseBrowser()
    if (!supabase) {
      setError("Supabase is not configured.")
      return
    }
    const url = new URL(window.location.href)
    const next = url.searchParams.get("next")
    const destination = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard"
    const code = url.searchParams.get("code")
    void (async () => {
      if (code) {
        const exchanged = await supabase.auth.exchangeCodeForSession(code)
        if (exchanged.error) {
          setError(exchanged.error.message)
          return
        }
      }
      const { data } = await supabase.auth.getSession()
      if (!data.session) {
        setError("Google did not return a session. Try again from the login page.")
        return
      }
      const profile = await supabase.from("users").select("onboarding_complete").eq("id", data.session.user.id).maybeSingle()
      window.location.replace(profile.data?.onboarding_complete ? destination : "/onboarding")
    })()
  }, [])

  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center px-5">
      <h1 className="text-4xl">{error ? "Could not sign in" : "Signing you in"}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{error || "Finishing the Google sign-in."}</p>
    </main>
  )
}
