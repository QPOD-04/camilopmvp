"use client"

import {
  FileTextIcon,
  LayoutDashboardIcon,
  LineChartIcon,
  ScissorsIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
  StoreIcon,
  UserRoundIcon,
} from "lucide-react"
import type { User } from "@/lib/domain/types"
import { ProductShell } from "@/components/camilot/product-shell"

const LINKS = [
  { href: "/creator/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/creator/discover", label: "Discover", icon: SearchIcon },
  { href: "/creator/applications", label: "Applications", icon: FileTextIcon },
  { href: "/creator/campaigns", label: "Campaigns", icon: SparklesIcon },
  { href: "/creator/affiliate", label: "Affiliate", icon: StoreIcon },
  { href: "/creator/clipping", label: "Clipping", icon: ScissorsIcon },
  { href: "/creator/performance", label: "Performance", icon: LineChartIcon },
  { href: "/creator/profile", label: "Profile", icon: UserRoundIcon },
  { href: "/creator/settings", label: "Settings", icon: SettingsIcon },
]

export function CreatorShell({ user, children }: { user: Omit<User, "passwordHash">; children: React.ReactNode }) {
  return (
    <ProductShell user={user} links={LINKS} homeHref="/creator/dashboard" subtitle="Creator">
      {children}
    </ProductShell>
  )
}
