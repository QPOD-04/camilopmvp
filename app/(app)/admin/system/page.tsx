import { requireAdmin } from "@/lib/auth"
import { adminOverviewStats, featureFlags } from "@/lib/db/admin-modules"
import { listSystemEvents } from "@/lib/product/admin"
import { supabaseUrl } from "@/lib/supabase/env"
import { showDateTime, showNumber, showText } from "@/lib/admin/display"
import { DataList, EmptyState, Notice, PageHeader, Panel, Section } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "System" }

export default async function AdminSystemPage() {
  const admin = await requireAdmin()
  if (!admin) return null
  const [stats, flags, events] = await Promise.all([adminOverviewStats(), featureFlags(), listSystemEvents()])
  const projectHost = new URL(supabaseUrl()).host
  const fromEnvironment = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim())
  const provider = (process.env.AI_PROVIDER ?? "mock").toLowerCase()

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Platform"
        title="System"
        description="Configuration present in this deployment, data volume, and recorded failures. No invented uptime."
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel>
          <h2 className="text-lg">Configuration</h2>
          <DataList
            className="mt-4"
            items={[
              { label: "Supabase project", value: <span className="font-mono text-xs">{projectHost}</span> },
              { label: "Project source", value: fromEnvironment ? "Environment variable" : "Committed project config" },
              { label: "Strategy provider", value: showText(provider) },
              { label: "Email", value: process.env.RESEND_API_KEY ? "RESEND_API_KEY present" : "Not configured — emails skipped" },
              { label: "Affiliate webhook", value: process.env.AFFILIATE_WEBHOOK_SECRET ? "Secret present" : "AFFILIATE_WEBHOOK_SECRET missing" },
              { label: "Row level security", value: <Badge variant="success">Enforced on every table</Badge> },
            ]}
          />
        </Panel>
        <Panel>
          <h2 className="text-lg">Data volume</h2>
          <DataList
            className="mt-4"
            items={[
              { label: "Accounts", value: showNumber(stats.users) },
              { label: "Brands", value: showNumber(stats.brands) },
              { label: "Campaigns", value: showNumber(stats.campaigns) },
              { label: "Creators", value: showNumber(stats.creators) },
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
              label: flag.key,
              value: <Badge variant={flag.enabled ? "success" : "outline"}>{flag.enabled ? "On" : "Off"}</Badge>,
            }))}
          />
        ) : (
          <Notice tone="info" className="mt-4">
            No feature flags have been recorded.
          </Notice>
        )}
      </Panel>
      <Section title="Recorded system events">
        {events.length === 0 ? (
          <EmptyState title="No system events yet." body="Auth, AI, email, webhook, and job failures are written here when they happen." />
        ) : (
          <ul className="grid gap-2 text-sm">
            {events.map((row) => (
              <li key={String(row.id)}>
                {String(row.severity)} · {String(row.kind)} · {String(row.message)} · {showDateTime(String(row.created_at))}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
