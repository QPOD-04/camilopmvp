"use client"

import { useEffect } from "react"
import { createSupabaseBrowser } from "@/lib/supabase/browser"

export default function RestorePage() {
  useEffect(() => {
    const next = new URL(window.location.href).searchParams.get("next") || "/dashboard"
    const safe = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard"
    const supabase = createSupabaseBrowser()
    if (!supabase) {
      window.location.replace("/login")
      return
    }
    void supabase.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token
      if (!token) {
        window.location.replace(`/login?next=${encodeURIComponent(safe)}`)
        return
      }
      const response = await fetch("/api/auth/handoff", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access_token: token }),
      })
      const body = (await response.json()) as { code?: string }
      if (!body.code) {
        window.location.replace("/login")
        return
      }
      const dest = new URL(safe, window.location.origin)
      dest.searchParams.set("c", body.code)
      window.location.replace(dest.pathname + dest.search)
    })
  }, [])

  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center px-5">
      <h1 className="text-4xl">Opening your workspace</h1>
      <p className="mt-3 text-sm text-muted-foreground">Restoring the signed-in session.</p>
    </main>
  )
}
