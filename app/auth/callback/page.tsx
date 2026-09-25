"use client"

import { useEffect, useState } from "react"
import { createSupabaseBrowser } from "@/lib/supabase/browser"
import { Eyebrow, Spinner } from "@/components/camilot/bits"
import { Logo } from "@/components/camilot/logo"

export default function AuthCallbackPage() {
  const [error, setError] = useState("")

  useEffect(() => {
    const supabase = createSupabaseBrowser()
    const url = new URL(window.location.href)
    const next = url.searchParams.get("next")
    const destination = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard"
    const code = url.searchParams.get("code")
    const denied = url.searchParams.get("error_description") ?? url.searchParams.get("error")
    void (async () => {
      if (!supabase) {
        setError("Supabase is not configured.")
        return
      }
      if (denied) {
        setError(denied)
        return
      }
      // The browser client itself exchanges the ?code= in this URL while it starts up,
      // which spends the one-time PKCE verifier. Exchanging it again here would always
      // fail with a missing verifier, so wait for that attempt and report its outcome.
      // initialize() is memoised, so awaiting it reads the result without repeating it.
      const started = await supabase.auth.initialize()
      const { data } = await supabase.auth.getSession()
      if (data.session) {
        window.location.assign(destination)
        return
      }
      if (started.error) {
        setError(started.error.message)
        return
      }
      setError(
        code
          ? "Google sign-in did not complete. Try again from the login page."
          : "Google did not return a session. Try again from the login page."
      )
    })()
  }, [])

  return (
    <main className="mx-auto grid grid-cols-1 min-h-screen max-w-md content-center px-5 text-center">
      <div className="flex justify-center">
        <Logo href="/" height={26} />
      </div>
      <Eyebrow className="mt-10">{error ? "Sign-in failed" : "One moment"}</Eyebrow>
      <h1 className="mt-2.5 text-2xl sm:text-[1.75rem]">{error ? "Could not sign in" : "Signing you in"}</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {error || "Finishing the Google sign-in."}
      </p>
      {error ? (
        <a
          href="/login"
          className="mt-6 text-[0.8125rem] font-medium underline decoration-border-strong underline-offset-4"
        >
          Back to log in
        </a>
      ) : (
        <span className="mt-6 flex justify-center text-muted-foreground">
          <Spinner className="size-5" />
        </span>
      )}
    </main>
  )
}
