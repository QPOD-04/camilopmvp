import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Notice, Spinner } from "@/components/camilot/bits"

export function OnboardingProgress({
  steps,
  current,
}: {
  steps: { id: string; label: string }[]
  current: number
}) {
  return (
    <ol className="grid grid-cols-1 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
      {steps.map((step, index) => {
        const number = index + 1
        const state = number < current ? "done" : number === current ? "current" : "todo"
        return (
          <li key={step.id} className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "num grid size-6 shrink-0 place-items-center rounded-full text-[0.6875rem] font-semibold",
                  state === "done" && "bg-primary text-primary-foreground",
                  state === "current" && "bg-coral text-white",
                  state === "todo" && "border border-border text-subtle"
                )}
              >
                {number}
              </span>
              <span className={cn("truncate text-xs", state === "todo" ? "text-subtle" : "font-medium text-foreground")}>
                {step.label}
              </span>
            </div>
            <div className={cn("mt-2 h-0.5 rounded-full", state === "todo" ? "bg-border" : "bg-primary")} />
          </li>
        )
      })}
    </ol>
  )
}

export function OnboardingActions({
  onBack,
  onSave,
  onNext,
  nextLabel = "Continue",
  pending,
  error,
  canBack,
}: {
  onBack?: () => void
  onSave?: () => void
  onNext?: () => void
  nextLabel?: string
  pending?: boolean
  error?: string
  canBack?: boolean
}) {
  return (
    <div className="sticky bottom-0 z-20 -mx-5 mt-8 border-t border-border bg-background/95 px-5 py-4 backdrop-blur-sm sm:-mx-0 sm:px-0">
      {error ? <Notice tone="error" className="mb-4">{error}</Notice> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {canBack ? (
            <Button type="button" variant="outline" onClick={onBack} disabled={pending}>
              Back
            </Button>
          ) : null}
          {onSave ? (
            <Button type="button" variant="ghost" onClick={onSave} disabled={pending}>
              Save progress
            </Button>
          ) : null}
        </div>
        <Button type="button" onClick={onNext} disabled={pending}>
          {pending ? <Spinner /> : null}
          {pending ? "Saving" : nextLabel}
        </Button>
      </div>
    </div>
  )
}
