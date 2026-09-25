import { requireBrand } from "@/lib/auth"
import {
  BarChart3Icon,
  LayoutDashboardIcon,
  ScissorsIcon,
  SettingsIcon,
  SparklesIcon,
  StoreIcon,
  UsersRoundIcon,
} from "lucide-react"
import { ProductShell } from "@/components/camilot/product-shell"

export const dynamic = "force-dynamic"

const LINKS = [
  { href: "/brand/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/brand/campaigns", label: "Campaigns", icon: SparklesIcon },
  { href: "/brand/discover", label: "Discover Creators", icon: UsersRoundIcon, soon: true },
  { href: "/brand/affiliate", label: "Affiliate", icon: StoreIcon, soon: true },
  { href: "/brand/clipping", label: "Clipping", icon: ScissorsIcon, soon: true },
  { href: "/brand/analytics", label: "Analytics", icon: BarChart3Icon, soon: true },
  { href: "/brand/settings", label: "Settings", icon: SettingsIcon },
]

export default async function BrandLayout({ children }: { children: React.ReactNode }) {
  const user = await requireBrand()
  return (
    <ProductShell user={user} links={LINKS} homeHref="/brand/dashboard" subtitle={user.companyName || "Brand"}>
      {children}
    </ProductShell>
  )
}
