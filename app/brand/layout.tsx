import { requireBrand } from "@/lib/auth"
import { BrandShell } from "@/components/camilot/brand/shell"

export const dynamic = "force-dynamic"

export default async function BrandLayout({ children }: { children: React.ReactNode }) {
  const user = await requireBrand()
  return <BrandShell user={user}>{children}</BrandShell>
}
