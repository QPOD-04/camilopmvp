import { requireAdmin } from "@/lib/auth"
import { listAiRuns } from "@/lib/product/admin"
import { showText } from "@/lib/admin/display"
import { DataList, EmptyState, Notice, PageHeader, Panel, Section } from "@/components/camilot/bits"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "AI" }

export default async function AdminAiPage() {
  const admin = await requireAdmin()
  if (!admin) return null
  const runs = await listAiRuns()
  const provider = (process.env.AI_PROVIDER ?? "mock").toLowerCase()
  const keyPresent =
    (provider === "openai" && Boolean(process.env.OPENAI_API_KEY)) ||
    (provider === "anthropic" && Boolean(process.env.ANTHROPIC_API_KEY)) ||
    (provider === "gemini" && Boolean(process.env.GEMINI_API_KEY))
  const live = provider !== "mock" && keyPresent
  const failures = runs.filter((row) => !row.success)

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader eyebrow="Intelligence" title="AI" description="Recorded strategy and matching runs. No invented latency or token counts." />
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg">Strategy generation</h2>
          <Badge variant={live ? "success" : "outline"}>{live ? "Provider configured" : "Deterministic fallback"}</Badge>
        </div>
        <DataList
          className="mt-4"
          items={[
            { label: "Configured provider", value: showText(provider) },
            { label: "API key present", value: keyPresent ? "Yes" : "No" },
            { label: "Recorded runs", value: String(runs.length) },
            { label: "Failures", value: String(failures.length) },
          ]}
        />
        {live ? null : (
          <Notice tone="info" className="mt-4">
            Set <code>AI_PROVIDER</code> and the matching API key (<code>OPENAI_API_KEY</code>, <code>ANTHROPIC_API_KEY</code>, or{" "}
            <code>GEMINI_API_KEY</code>) to use a model. Until then the deterministic planner is labeled as such.
          </Notice>
        )}
      </Panel>
      <Section title="Recent runs">
        {runs.length === 0 ? (
          <EmptyState title="No AI runs recorded yet." body="A row is written when a strategy or match is generated." />
        ) : (
          <ul className="grid gap-2 text-sm">
            {runs.map((row) => (
              <li key={String(row.id)} className="flex flex-wrap justify-between gap-3 border-b border-border py-2">
                <span>
                  {String(row.kind)} · {String(row.provider)} {row.success ? "ok" : "failed"}
                  {row.latency_ms != null ? ` · ${row.latency_ms}ms` : ""}
                  {row.input_tokens != null ? ` · ${row.input_tokens}/${row.output_tokens ?? 0} tokens` : ""}
                </span>
                <span className="text-muted-foreground">{String(row.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
