import { requireAdmin } from "@/lib/auth"
import { showText } from "@/lib/admin/display"
import { DataList, Notice, PageHeader, Panel } from "@/components/camilot/bits"
import { ModuleFoundation } from "@/components/camilot/admin/module-foundation"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "AI" }

const CAPABILITIES = [
  {
    name: "Prompt management",
    detail: "Edit the strategy prompt and keep a version history, rather than changing code.",
    blockedOn: "prompt storage and a review step",
  },
  {
    name: "Generation log",
    detail: "Every strategy generation with its provider, latency, token cost and whether it fell back.",
    blockedOn: "a generation log table",
  },
  {
    name: "Output review",
    detail: "Flag a generated strategy an operator had to correct, so the prompt can be improved.",
    blockedOn: "the generation log",
  },
  {
    name: "Creator matching model",
    detail: "Tune how creators are scored against a brief, and see why a creator was matched.",
    blockedOn: "match explanations recorded at sourcing time",
  },
]

/**
 * AI module foundation.
 *
 * The one thing worth stating truthfully here is which provider is configured, because that
 * changes whether strategies are generated or produced by the deterministic fallback. Nothing
 * else is instrumented, so nothing else is reported.
 */
export default async function AdminAiPage() {
  const admin = await requireAdmin()
  if (!admin) return null

  const provider = (process.env.AI_PROVIDER ?? "mock").toLowerCase()
  const keyPresent =
    (provider === "openai" && Boolean(process.env.OPENAI_API_KEY)) ||
    (provider === "anthropic" && Boolean(process.env.ANTHROPIC_API_KEY)) ||
    (provider === "gemini" && Boolean(process.env.GEMINI_API_KEY))
  const live = provider !== "mock" && keyPresent

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow="Intelligence"
        title="AI"
        description="How Camilot generates campaign strategy, and what still needs instrumenting."
      />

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
            {
              label: "Active path",
              value: live ? "Model generation, with fallback on error" : "Deterministic generator",
            },
          ]}
        />
        {live ? null : (
          <Notice tone="info" className="mt-4">
            Strategies are produced by the deterministic generator in <code>lib/strategy/generate.ts</code>. It is
            rule-based, not a model, so output is stable and no key is required. Set <code>AI_PROVIDER</code> and the
            matching API key to use a model instead.
          </Notice>
        )}
      </Panel>

      <ModuleFoundation
        summary="Strategy generation works today. The controls and observability around it do not exist."
        capabilities={CAPABILITIES}
      />
    </div>
  )
}
