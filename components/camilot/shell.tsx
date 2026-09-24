"use client"

import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { cn } from "cn"
import {
  CoinsIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MenuIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UsersRoundIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react"
import { CREDITS_PER_CREATOR } from "@/lib/domain/constants"
import type { User } from "@/lib/domain/types"
import { daysUntil } from "@/lib/format"
import { Logo } from "@/components/camilot/logo"
import { Meter } from "@/components/camilot/bits"
import { createSupabaseBrowser } from "@/lib/supabase/browser"

type SessionUser = Omit<User, "passwordHash">

type NavLink = { href: string; label: string; icon: LucideIcon }

const LINKS: NavLink[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/campaigns", label: "Campaigns", icon: SparklesIcon },
  { href: "/creators", label: "Creators", icon: UsersRoundIcon },
  { href: "/credits", label: "Credits", icon: CoinsIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
]

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`))
}

function signOut() {
  const supabase = createSupabaseBrowser()
  void (supabase ? supabase.auth.signOut() : Promise.resolve()).then(() => {
    window.location.assign("/login")
  })
}

function initials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "C"
  )
}

function SidebarBody({
  links,
  pathname,
  user,
  balance,
  allowanceHint,
  remainingPercent,
  onNavigate,
}: {
  links: NavLink[]
  pathname: string
  user: SessionUser
  balance: number
  allowanceHint: string
  remainingPercent: number
  onNavigate?: () => void
}) {
  return (
    <>
      <nav className="flex-1 space-y-0.5 px-3 py-4">
        {links.map((link) => {
          const active = isActive(pathname, link.href)
          const Icon = link.icon
          return (
            <a
              key={link.href}
              href={link.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors duration-150",
                active
                  ? "bg-surface-sunken font-medium text-foreground"
                  : "text-muted-foreground hover:bg-surface-sunken/70 hover:text-foreground"
              )}
            >
              {active ? (
                <span className="absolute top-1/2 left-0 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-coral" aria-hidden />
              ) : null}
              <Icon className={cn("size-4 shrink-0", active ? "text-foreground" : "text-subtle")} />
              {link.label}
            </a>
          )
        })}
      </nav>

      <div className="border-t border-border p-3">
        <a
          href="/credits"
          onClick={onNavigate}
          className="block rounded-lg px-3 py-3 transition-colors duration-150 hover:bg-surface-sunken"
        >
          <span className="flex items-baseline justify-between gap-2">
            <span className="eyebrow">Credits</span>
            <span className="num text-sm font-semibold">{balance}</span>
          </span>
          <Meter
            className="mt-2.5"
            value={remainingPercent}
            tone={balance < CREDITS_PER_CREATOR ? "coral" : "cobalt"}
            label="Credits remaining this cycle"
          />
          <span className="mt-2 block text-xs text-muted-foreground">{allowanceHint}</span>
        </a>
      </div>

      <div className="flex items-center gap-2.5 border-t border-border p-3">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground"
          aria-hidden
        >
          {initials(user.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.8125rem] font-medium">{user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.companyName}</span>
        </span>
        <button
          type="button"
          onClick={signOut}
          aria-label="Log out"
          title="Log out"
          className="grid size-8 shrink-0 place-items-center rounded-md text-subtle transition-colors duration-150 hover:bg-surface-sunken hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none"
        >
          <LogOutIcon className="size-4" />
        </button>
      </div>
    </>
  )
}

export function AppShell({
  user,
  balance,
  allowance,
  cycleEnd,
  children,
}: {
  user: SessionUser
  balance: number
  allowance: number
  cycleEnd: string
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const links = user.role === "admin" ? [...LINKS, { href: "/admin", label: "Admin", icon: ShieldCheckIcon }] : LINKS
  const creatorsLeft = Math.floor(balance / CREDITS_PER_CREATOR)
  const days = daysUntil(cycleEnd)
  const allowanceHint = `${creatorsLeft} creator${creatorsLeft === 1 ? "" : "s"} left · resets in ${days}d`
  const remainingPercent = allowance > 0 ? Math.round((balance / allowance) * 100) : 0

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = ""
    }
  }, [open])

  const sidebar = (onNavigate?: () => void) => (
    <SidebarBody
      links={links}
      pathname={pathname}
      user={user}
      balance={balance}
      allowanceHint={allowanceHint}
      remainingPercent={remainingPercent}
      onNavigate={onNavigate}
    />
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      {/* Desktop rail */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-border bg-sidebar lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b border-border px-5">
          <Logo href="/dashboard" height={26} />
        </div>
        {sidebar()}
      </aside>

      {/* Mobile bar */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur-sm lg:hidden">
        <Logo href="/dashboard" height={22} />
        <div className="flex items-center gap-2">
          <a
            href="/credits"
            className="num rounded-md bg-surface-sunken px-2.5 py-1.5 text-xs font-semibold"
          >
            {balance}
            <span className="ml-1 font-normal text-muted-foreground">cr</span>
          </a>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            className="grid size-9 place-items-center rounded-md border border-border bg-surface text-foreground"
          >
            <MenuIcon className="size-4" />
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      <div
        className={cn(
          // Clips the off-screen drawer so its transform cannot widen the document.
          "fixed inset-0 z-50 overflow-hidden lg:hidden",
          open ? "pointer-events-auto" : "pointer-events-none"
        )}
        aria-hidden={!open}
      >
        <div
          className={cn(
            "absolute inset-0 bg-[oklch(0.27_0.085_272_/_0.32)] transition-opacity duration-200",
            open ? "opacity-100" : "opacity-0"
          )}
          onClick={() => setOpen(false)}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
          className={cn(
            "absolute inset-y-0 right-0 flex w-[17rem] max-w-[85%] flex-col bg-sidebar shadow-xl transition-transform duration-200 ease-out",
            open ? "translate-x-0" : "translate-x-full"
          )}
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
            <Logo href="/dashboard" height={22} />
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-surface-sunken hover:text-foreground"
            >
              <XIcon className="size-4" />
            </button>
          </div>
          {sidebar(() => setOpen(false))}
        </div>
      </div>

      <div className="min-w-0">
        <main className="mx-auto w-full max-w-[78rem] px-5 py-8 sm:px-8 lg:px-10 lg:py-12">{children}</main>
      </div>
    </div>
  )
}
