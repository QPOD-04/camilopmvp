import { requireAdmin } from "@/lib/auth"
import { featureFlags } from "@/lib/db/admin-modules"
import { showDateTime, showText } from "@/lib/admin/display"
import { EmptyState, Notice, PageHeader } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Feature flags" }

export default async function FeatureFlagsPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  const flags = await featureFlags()

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Governance"
        title="Feature flags"
        description="Switches that let a module reach part of the platform before all of it."
      />

      {flags.length ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <Table className="min-w-[640px]">
            <TableHeader>
              <TableRow>
                <TableHead>Key</TableHead>
                <TableHead>What it controls</TableHead>
                <TableHead>State</TableHead>
                <TableHead>Last changed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {flags.map((flag) => (
                <TableRow key={flag.key}>
                  <TableCell className="font-mono text-xs">{flag.key}</TableCell>
                  <TableCell className="text-muted-foreground">{showText(flag.description)}</TableCell>
                  <TableCell>
                    <Badge variant={flag.enabled ? "success" : "outline"}>{flag.enabled ? "On" : "Off"}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {showDateTime(flag.updatedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title="No feature flags recorded"
          body="The flag table exists so a module can be rolled out gradually. A flag is added when a module needs one, so an empty list means nothing is currently gated."
        />
      )}

      <Notice tone="info" title="Read only for now">
        Flags are read here but cannot yet be toggled from the panel. Turning a flag on or off is part of the admin
        controls module, which is not built.
      </Notice>
    </div>
  )
}
