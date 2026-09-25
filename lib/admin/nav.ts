/**
 * The admin panel's information architecture.
 *
 * One declaration drives the sidebar, the section sub-navigation and the breadcrumb, so a new
 * module cannot appear in one place and be missing from another.
 */

export type AdminNavChild = { label: string; href: string }

export type AdminNavSection = {
  label: string
  href: string
  /** Lucide icon name, resolved in the client component so this stays a plain data module. */
  icon: string
  children?: AdminNavChild[]
}

export const ADMIN_SECTIONS: AdminNavSection[] = [
  { label: "Overview", href: "/admin", icon: "gauge" },
  { label: "Brands", href: "/admin/brands", icon: "building" },
  {
    label: "Creators",
    href: "/admin/creators",
    icon: "users",
    children: [
      { label: "Creator Database", href: "/admin/creators" },
      { label: "Import Creators", href: "/admin/creators/import" },
      { label: "Import History", href: "/admin/creators/imports" },
      { label: "Creator Performance", href: "/admin/creators/performance" },
      { label: "Duplicate merges", href: "/admin/creators/merges" },
    ],
  },
  { label: "Campaigns", href: "/admin/campaigns", icon: "sparkles" },
  { label: "Affiliate", href: "/admin/affiliate", icon: "link" },
  { label: "Clipping", href: "/admin/clipping", icon: "scissors" },
  { label: "Analytics", href: "/admin/analytics", icon: "chart" },
  { label: "AI", href: "/admin/ai", icon: "brain" },
  { label: "System", href: "/admin/system", icon: "server" },
  {
    label: "Controls",
    href: "/admin/controls",
    icon: "sliders",
    children: [
      { label: "Users", href: "/admin/users" },
      { label: "Requests", href: "/admin/requests" },
      { label: "Disputes", href: "/admin/disputes" },
      { label: "Payouts", href: "/admin/payouts" },
      { label: "Feature flags", href: "/admin/controls/flags" },
      { label: "Admin log", href: "/admin/controls/log" },
    ],
  },
]

/** Longest-prefix match so /admin/creators/import resolves to Creators, not Overview. */
export function activeSection(pathname: string): AdminNavSection | null {
  const candidates = ADMIN_SECTIONS.filter((section) =>
    section.href === "/admin" ? pathname === "/admin" : pathname === section.href || pathname.startsWith(`${section.href}/`)
  )
  if (candidates.length) {
    return candidates.reduce((best, section) => (section.href.length > best.href.length ? section : best))
  }
  // Users and Requests live under Controls but keep their original top-level URLs.
  const controls = ADMIN_SECTIONS.find((section) => section.label === "Controls")
  if (controls?.children?.some((child) => pathname === child.href || pathname.startsWith(`${child.href}/`))) {
    return controls
  }
  return null
}
