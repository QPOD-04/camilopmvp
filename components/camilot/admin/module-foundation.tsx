import { CircleDashedIcon } from "lucide-react"
import { Notice, Panel } from "@/components/camilot/bits"

/**
 * The shared body of an admin module that is structure only.
 *
 * These modules exist so the admin panel's shape is settled before the systems behind them
 * are built. They deliberately render no metrics, charts or tables of their own: anything
 * shown here would be invented. Each lists what it will contain and states plainly that the
 * capability is not built yet.
 */

export type PlannedCapability = {
  name: string
  detail: string
  /** What has to exist before this can be built. */
  blockedOn?: string
}

export function ModuleFoundation({
  summary,
  capabilities,
  dependsOn,
}: {
  summary: string
  capabilities: PlannedCapability[]
  dependsOn?: string
}) {
  return (
    <div className="grid grid-cols-1 gap-6">
      <Notice tone="info" title="This module is structure only">
        {summary} Nothing on this page reports a measurement, because the system behind it is
        not built yet.
      </Notice>

      <Panel>
        <h2 className="text-lg">Planned in this module</h2>
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {capabilities.map((capability) => (
            <li key={capability.name} className="rounded-xl border border-border bg-surface-sunken p-4">
              <p className="flex items-center gap-2 text-[0.9375rem] font-medium">
                <CircleDashedIcon className="size-4 shrink-0 text-subtle" aria-hidden />
                {capability.name}
              </p>
              <p className="mt-1.5 text-[0.8125rem] leading-6 text-muted-foreground">{capability.detail}</p>
              {capability.blockedOn ? (
                <p className="mt-2 text-xs text-subtle">Needs: {capability.blockedOn}</p>
              ) : null}
            </li>
          ))}
        </ul>
        {dependsOn ? (
          <p className="mt-5 border-t border-border pt-4 text-[0.8125rem] leading-6 text-muted-foreground">
            {dependsOn}
          </p>
        ) : null}
      </Panel>
    </div>
  )
}
