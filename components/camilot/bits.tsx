import { cn } from "cn"

export function Notice({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warning" | "error" | "success"
  title?: string
  children: React.ReactNode
}) {
  const tones = {
    info: "border-border bg-card",
    warning: "border-copper/40 bg-accent",
    error: "border-destructive/30 bg-destructive/5",
    success: "border-pine/30 bg-pine/5",
  }
  return (
    <div className={cn("rounded-2xl border px-4 py-3 text-sm", tones[tone])}>
      {title ? <p className="font-medium">{title}</p> : null}
      <div className={title ? "mt-1 text-muted-foreground" : ""}>{children}</div>
    </div>
  )
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: React.ReactNode
}) {
  return (
    <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
      <h2 className="text-3xl">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">{body}</p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function ShareBar({
  items,
  className,
}: {
  items: { label: string; percent: number; tone?: "pine" | "copper" | "ink" }[]
  className?: string
}) {
  const tones = {
    pine: "bg-pine",
    copper: "bg-copper",
    ink: "bg-foreground/80",
  }
  return (
    <div className={className}>
      <div className="flex h-3 overflow-hidden rounded-full bg-muted">
        {items.map((item) => (
          <div
            key={item.label}
            className={tones[item.tone ?? "pine"]}
            style={{ width: `${Math.max(item.percent, 0)}%` }}
            title={`${item.label} ${item.percent}%`}
          />
        ))}
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">{item.label}</span>
            <span className="font-medium tabular-nums">{item.percent}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Chips({
  options,
  value,
  onChange,
}: {
  options: string[]
  value: string[]
  onChange: (next: string[]) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = value.includes(option)
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((item) => item !== option) : [...value, option])}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition-colors",
              on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
            )}
          >
            {option}
          </button>
        )
      })}
    </div>
  )
}

export function SingleChips({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string; hint?: string }[]
  value: string
  onChange: (next: string) => void
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((option) => {
        const on = value === option.id
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(option.id)}
            className={cn(
              "rounded-2xl border px-3 py-3 text-left transition-colors",
              on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
            )}
          >
            <span className="block text-sm font-medium">{option.label}</span>
            {option.hint ? (
              <span className={cn("mt-1 block text-xs", on ? "text-primary-foreground/80" : "text-muted-foreground")}>
                {option.hint}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
