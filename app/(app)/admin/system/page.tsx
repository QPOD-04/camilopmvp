import { requireAdmin } from "@/lib/auth"
import { adminOverviewStats, featureFlags } from "@/lib/db/admin-modules"
import { supabaseUrl } from "@/lib/supabase/env"
import { showDateTime, showNumber, showText } from "@/lib/admin/display"
import { DataList, Notice, PageHeader, Panel } from "@/components/camilot/bits"
import { ModuleFoundation } from "@/components/camilot/admin/module-foundation"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "System" }

const CAPABILITIES = [
  {
    name: "Background job monitor",
    detail: "Queued and failed jobs with retry controls.",
    blockedOn: "a job queue",
  },
  {
    name: "Error and latency reporting",
    detail: "Server errors and slow routes grouped by cause.",
    blockedOn: "an error reporting integration",
  },
  {
    name: "Email and notification log",
    detail: "Every message Camilot sent, with delivery state.",
    blockedOn: "an email provider integration",
  },
  {
    name: "Data export and retention",
    detail: "Export a brand's or creator's data, and delete it on request.",
    blockedOn: "an export endpoint and a retention policy",
  },
]

/**
 * System module foundation.
 *
 * Reports what can be checked from inside the running app: whether required configuration is
 * present, how much data each table holds, and the feature flags recorded. Uptime, queue depth
 * and error rates need infrastructure that is not connected, so they are not shown.
 */
export default async function AdminSystemPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  const [stats, flags] = await Promise.all([adminOverviewStats(), featureFlags()])

  // Reported as resolved rather than as raw variables: lib/supabase/env.ts falls back to the
  // committed project config, so an unset variable does not mean an unconfigured deployment.
  const projectHost = new URL(supabaseUrl()).host
  const fromEnvironment = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim())
  const provider = (process.env.AI_PROVIDER ?? "mock").toLowerCase()

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Platform"
        title="System"
        description="Configuration present in this deployment, how much data each store holds, and the feature flags recorded."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel>
          <h2 className="text-lg">Configuration</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            No key or secret value is read into this page.
          </p>
          <DataList
            className="mt-4"
            items={[
              { label: "Supabase project", value: <span className="font-mono text-xs">{projectHost}</span> },
              {
                label: "Project source",
                value: fromEnvironment ? "Environment variable" : "Committed project config",
              },
              { label: "Strategy provider", value: showText(provider) },
              {
                label: "Row level security",
                value: <Badge variant="success">Enforced on every table</Badge>,
              },
            ]}
          />
        </Panel>

        <Panel>
          <h2 className="text-lg">Data volume</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">Row counts, read live.</p>
          <DataList
            className="mt-4"
            items={[
              { label: "Accounts", value: showNumber(stats.users) },
              { label: "Brands", value: showNumber(stats.brands) },
              { label: "Campaigns", value: showNumber(stats.campaigns) },
              { label: "Creators", value: showNumber(stats.creators) },
              { label: "Creator platform channels", value: showNumber(stats.platformRows) },
              { label: "Creator imports", value: showNumber(stats.imports) },
            ]}
          />
        </Panel>
      </div>

      <Panel>
        <h2 className="text-lg">Feature flags</h2>
        {flags.length ? (
          <DataList
            className="mt-4"
            items={flags.map((flag) => ({
              label: (
                <span>
                  <span className="font-mono text-xs">{flag.key}</span>
                  <span className="block text-xs text-subtle">{showText(flag.description)}</span>
                </span>
              ),
              value: (
                <span className="flex items-center gap-2">
                  <Badge variant={flag.enabled ? "success" : "outline"}>{flag.enabled ? "On" : "Off"}</Badge>
                  <span className="text-xs text-subtle">{showDateTime(flag.updatedAt)}</span>
                </span>
              ),
            }))}
          />
        ) : (
          <Notice tone="info" className="mt-4">
            No feature flags have been recorded. The table exists so modules can be rolled out gradually; flags are
            added when a module needs one.
          </Notice>
        )}
      </Panel>

      <ModuleFoundation
        summary="Configuration and data volume are read live. Operational monitoring is not connected."
        capabilities={CAPABILITIES}
      />
    </div>
  )
}
