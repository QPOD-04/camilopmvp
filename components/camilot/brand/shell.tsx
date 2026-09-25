"use client"

import {
  BarChart3Icon,
  LayoutDashboardIcon,
  ScissorsIcon,
  SettingsIcon,
  SparklesIcon,
  StoreIcon,
  UsersRoundIcon,
} from "lucide-react"
import type { User } from "@/lib/domain/types"
import { ProductShell } from "@/components/camilot/product-shell"

const LINKS = [
  { href: "/brand/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/brand/campaigns", label: "Campaigns", icon: SparklesIcon },
  { href: "/brand/creators", label: "Discover Creators", icon: UsersRoundIcon },
  { href: "/brand/affiliate", label: "Affiliate", icon: StoreIcon },
  { href: "/brand/clipping", label: "Clipping", icon: ScissorsIcon },
  { href: "/brand/analytics", label: "Analytics", icon: BarChart3Icon },
  { href: "/brand/settings", label: "Settings", icon: SettingsIcon },
]

export function BrandShell({ user, children }: { user: Omit<User, "passwordHash">; children: React.ReactNode }) {
  return (
    <ProductShell user={user} links={LINKS} homeHref="/brand/dashboard" subtitle={user.companyName || "Brand"}>
      {children}
    </ProductShell>
  )
}
