"use client"

import { usePathname } from "next/navigation"
import {
  BrainIcon,
  BuildingIcon,
  ChartNoAxesColumnIcon,
  GaugeIcon,
  type LucideIcon,
  LinkIcon,
  ScissorsIcon,
  ServerIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  UsersRoundIcon,
} from "lucide-react"
import { cn } from "cn"
import { ADMIN_SECTIONS, activeSection } from "@/lib/admin/nav"

const ICONS: Record<string, LucideIcon> = {
  gauge: GaugeIcon,
  building: BuildingIcon,
  users: UsersRoundIcon,
  sparkles: SparklesIcon,
  link: LinkIcon,
  scissors: ScissorsIcon,
  chart: ChartNoAxesColumnIcon,
  brain: BrainIcon,
  server: ServerIcon,
  sliders: SlidersHorizontalIcon,
}

/**
 * Two rows rather than a nested sidebar: the operating system's modules on top, the active
 * module's pages beneath. A second sidebar inside the app shell would compete with the
 * product navigation already on the left.
 */
export function AdminNav() {
  const pathname = usePathname()
  const current = activeSection(pathname)

  return (
    <div className="grid grid-cols-1 gap-0">
      <nav aria-label="Admin modules" className="scrollbar-slim -mb-px flex gap-1 overflow-x-auto border-b border-border">
        {ADMIN_SECTIONS.map((section) => {
          const active = current?.href === section.href
          const Icon = ICONS[section.icon] ?? GaugeIcon
          return (
            <a
              key={section.href}
              href={section.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex shrink-0 items-center gap-2 px-3 pb-3 text-[0.8125rem] font-medium whitespace-nowrap transition-colors duration-150",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className={cn("size-4", active ? "text-coral" : "text-subtle")} />
              {section.label}
              {active ? (
                <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-coral" aria-hidden />
              ) : null}
            </a>
          )
        })}
      </nav>

      {current?.children?.length ? (
        <nav aria-label={`${current.label} pages`} className="scrollbar-slim flex gap-1 overflow-x-auto pt-3">
          {current.children.map((child) => {
            const active = pathname === child.href
            return (
              <a
                key={child.href}
                href={child.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-md px-2.5 py-1.5 text-[0.8125rem] font-medium whitespace-nowrap transition-colors duration-150",
                  active
                    ? "bg-surface-sunken text-foreground"
                    : "text-muted-foreground hover:bg-surface-sunken hover:text-foreground"
                )}
              >
                {child.label}
              </a>
            )
          })}
        </nav>
      ) : null}
    </div>
  )
}
