"use client"

import { usePathname } from "next/navigation"
import { cn } from "cn"

const LINKS = [
  { label: "Overview", href: "/admin" },
  { label: "Campaigns", href: "/admin/campaigns" },
  { label: "Creators", href: "/admin/creators" },
  { label: "Users", href: "/admin/users" },
  { label: "Requests", href: "/admin/requests" },
]

export function AdminNav() {
  const pathname = usePathname()
  return (
    <nav className="scrollbar-slim -mb-px flex gap-6 overflow-x-auto border-b border-border">
      {LINKS.map((link) => {
        const active = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href)
        return (
          <a
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative shrink-0 pb-3 text-[0.8125rem] font-medium whitespace-nowrap transition-colors duration-150",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {link.label}
            {active ? (
              <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-coral" aria-hidden />
            ) : null}
          </a>
        )
      })}
    </nav>
  )
}
