"use client"

import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { CREDITS_PER_CREATOR } from "@/lib/domain/constants"
import type { User } from "@/lib/domain/types"
import { daysUntil } from "@/lib/format"
import { Logo } from "@/components/cadence/logo"
import { clearSessionCookie, createSupabaseBrowser, keepSession } from "@/lib/supabase/browser"
import { Button } from "@/components/ui/button"

type SessionUser = Omit<User, "passwordHash">

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/campaigns", label: "Campaigns" },
  { href: "/creators", label: "Creators" },
  { href: "/credits", label: "Credits" },
  { href: "/settings", label: "Settings" },
]

export function AppShell({
  user,
  balance,
  cycleEnd,
  children,
}: {
  user: SessionUser
  balance: number
  cycleEnd: string
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const supabase = createSupabaseBrowser()
    if (!supabase) return
    void keepSession(supabase)
    const timer = window.setInterval(() => void keepSession(supabase), 10 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [])
  const links = user.role === "admin" ? [...LINKS, { href: "/admin", label: "Admin" }] : LINKS
  const creatorsLeft = Math.floor(balance / CREDITS_PER_CREATOR)

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-border bg-card md:min-h-screen md:border-r md:border-b-0">
        <div className="flex items-center justify-between px-4 py-4 md:px-5">
          <Logo href="/dashboard" />
          <button
            type="button"
            className="rounded-lg border border-border px-3 py-1.5 text-sm md:hidden"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
        <nav className={`${open ? "block" : "hidden"} space-y-1 px-3 pb-4 md:block md:px-4`}>
          {links.map((link) => {
            const active = pathname === link.href || (link.href !== "/dashboard" && pathname.startsWith(link.href))
            return (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`block rounded-xl px-3 py-2 text-sm ${active ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              >
                {link.label}
              </a>
            )
          })}
          <div className="pt-2">
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-start"
              onClick={() => {
                const supabase = createSupabaseBrowser()
                void (supabase ? supabase.auth.signOut() : Promise.resolve()).then(() => {
                  clearSessionCookie()
                  window.location.assign("/login")
                })
              }}
            >
              Log out
            </Button>
          </div>
        </nav>
      </aside>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 md:px-8">
          <p className="text-sm text-muted-foreground">
            {user.companyName}
            <span className="px-1.5">·</span>
            {user.name}
          </p>
          <a href="/credits" className="rounded-full border border-border bg-card px-3 py-1.5 text-sm">
            <span className="font-medium">{balance} credits</span>
            <span className="text-muted-foreground"> · {creatorsLeft} creators · resets in {daysUntil(cycleEnd)}d</span>
          </a>
        </div>
        <main className="px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  )
}
