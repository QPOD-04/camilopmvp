"use client"

import { useEffect } from "react"

export function SessionNav() {
  useEffect(() => {
    const current = new URL(window.location.href)
    if (current.searchParams.has("c")) {
      current.searchParams.delete("c")
      window.history.replaceState(null, "", current.pathname + current.search + current.hash)
    }

    async function onClick(event: MouseEvent) {
      const target = event.target
      if (!(target instanceof Element)) return
      const anchor = target.closest("a")
      if (!anchor?.href) return
      const dest = new URL(anchor.href)
      if (dest.origin !== window.location.origin) return
      if (dest.pathname === "/login" || dest.pathname === "/signup" || dest.pathname.startsWith("/api")) return
      const raw = window.localStorage.getItem("cadence-auth")
      if (!raw) return
      let token = ""
      try {
        token = String(JSON.parse(raw).access_token ?? "")
      } catch {
        return
      }
      if (!token) return
      event.preventDefault()
      event.stopPropagation()
      const response = await fetch("/api/auth/handoff", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access_token: token }),
      })
      const data = (await response.json()) as { code?: string }
      if (!data.code) return
      dest.searchParams.set("c", data.code)
      window.location.assign(dest.pathname + dest.search)
    }

    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [])

  return null
}
