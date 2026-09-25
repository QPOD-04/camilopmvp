import { requireCreator } from "@/lib/auth"
import {
  FileTextIcon,
  LayoutDashboardIcon,
  LineChartIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
  UserRoundIcon,
} from "lucide-react"
import { ProductShell } from "@/components/camilot/product-shell"

export const dynamic = "force-dynamic"

const LINKS = [
  { href: "/creator/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/creator/discover", label: "Discover", icon: SearchIcon, soon: true },
  { href: "/creator/applications", label: "Applications", icon: FileTextIcon, soon: true },
  { href: "/creator/campaigns", label: "Campaigns", icon: SparklesIcon, soon: true },
  { href: "/creator/performance", label: "Performance", icon: LineChartIcon },
  { href: "/creator/profile", label: "Profile", icon: UserRoundIcon },
  { href: "/creator/settings", label: "Settings", icon: SettingsIcon },
]

export default async function CreatorLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCreator()
  return (
    <ProductShell user={user} links={LINKS} homeHref="/creator/dashboard" subtitle="Creator">
      {children}
    </ProductShell>
  )
}
