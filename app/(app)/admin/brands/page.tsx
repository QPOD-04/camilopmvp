import { requireAdmin } from "@/lib/auth"
import { adminBrands } from "@/lib/db/admin-modules"
import { showDate, showNumber, showText } from "@/lib/admin/display"
import { EmptyState, Notice, PageHeader } from "@/components/camilot/bits"
import { ModuleFoundation } from "@/components/camilot/admin/module-foundation"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Brands" }

const CAPABILITIES = [
  {
    name: "Brand approval and verification",
    detail: "Review a new brand's profile and website before it can request sourcing.",
    blockedOn: "a brand verification state on the brands table",
  },
  {
    name: "Account health",
    detail: "Credits remaining, campaigns in flight and time since last activity per brand.",
    blockedOn: "campaign activity reporting",
  },
  {
    name: "Plan and billing controls",
    detail: "Change a brand's plan, grant credits and inspect payment history.",
    blockedOn: "the payments integration",
  },
  {
    name: "Brand notes and ownership",
    detail: "Assign an operator to a brand and keep a running account history.",
  },
]

export default async function AdminBrandsPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  const brands = await adminBrands()

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Brands"
        title="Brands"
        description="Every brand account on Camilot, with the profile onboarding produced and its campaign count."
      />

      {brands.length ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow>
                <TableHead>Brand</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Website</TableHead>
                <TableHead className="text-right">Campaigns</TableHead>
                <TableHead>Profile</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {brands.map((brand) => (
                <TableRow key={brand.id}>
                  <TableCell className="font-medium">{showText(brand.name || brand.companyName)}</TableCell>
                  <TableCell className="text-muted-foreground">{showText(brand.ownerName)}</TableCell>
                  <TableCell>{showText(brand.category)}</TableCell>
                  <TableCell>{showText(brand.businessModel)}</TableCell>
                  <TableCell className="max-w-[220px] truncate">
                    {brand.websiteUrl ? (
                      <a
                        className="underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
                        href={brand.websiteUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        {brand.websiteUrl.replace(/^https?:\/\//, "")}
                      </a>
                    ) : (
                      showText(brand.websiteUrl)
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{showNumber(brand.campaigns)}</TableCell>
                  <TableCell>
                    <Badge variant={brand.hasProfile ? "success" : "outline"}>
                      {brand.hasProfile ? "Built" : "Not built"}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{showDate(brand.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title="No brands yet"
          body="A brand record is created when an account completes onboarding. None have been created so far."
        />
      )}

      <Notice tone="info" title="Read only for now">
        This list reflects the brands table as it stands. Approval, plan changes and account health are part of the
        brand module still to be built.
      </Notice>

      <ModuleFoundation
        summary="The brand list above is real. Everything else in this module is still to be built."
        capabilities={CAPABILITIES}
      />
    </div>
  )
}
