import { cn } from "cn"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  InfoIcon,
  OctagonAlertIcon,
  type LucideIcon,
} from "lucide-react"

/* ---------------------------------------------------------------------------
 * Page furniture
 * ------------------------------------------------------------------------ */

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("eyebrow", className)}>{children}</p>
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
  className,
}: {
  eyebrow?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  meta?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn("grid gap-5", className)}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow ? <Eyebrow className="mb-2.5">{eyebrow}</Eyebrow> : null}
          <h1 className="text-[1.75rem] leading-[1.1] sm:text-[2.125rem] lg:text-[2.5rem]">{title}</h1>
          {description ? (
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {meta}
    </header>
  )
}

/** Titled region separated by a hairline rather than wrapped in yet another card. */
export function Section({
  eyebrow,
  title,
  description,
  actions,
  children,
  className,
}: {
  eyebrow?: React.ReactNode
  title?: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn("grid gap-4", className)}>
      {title || eyebrow || actions ? (
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-border pb-3">
          <div className="min-w-0">
            {eyebrow ? <Eyebrow className="mb-1.5">{eyebrow}</Eyebrow> : null}
            {title ? <h2 className="text-lg leading-tight sm:text-xl">{title}</h2> : null}
            {description ? (
              <p className="mt-1.5 max-w-xl text-sm leading-6 text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  )
}

/** Quiet bordered surface. Used when content genuinely needs containment. */
export function Panel({
  children,
  className,
  tone = "default",
  padded = true,
}: {
  children: React.ReactNode
  className?: string
  tone?: "default" | "sunken" | "ink" | "coral"
  padded?: boolean
}) {
  const tones = {
    default: "border border-border bg-card",
    sunken: "bg-surface-sunken",
    ink: "bg-primary text-primary-foreground",
    coral: "border border-coral/25 bg-coral-soft",
  }
  return <div className={cn("rounded-xl", tones[tone], padded && "p-5", className)}>{children}</div>
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("rule", className)} />
}

/* ---------------------------------------------------------------------------
 * Metrics
 * ------------------------------------------------------------------------ */

export function Metric({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  size = "default",
  className,
}: {
  label: React.ReactNode
  value: React.ReactNode
  hint?: React.ReactNode
  icon?: LucideIcon
  tone?: "default" | "coral" | "cobalt" | "success" | "warning" | "danger" | "ink"
  size?: "default" | "lg"
  className?: string
}) {
  const valueTones = {
    default: "text-foreground",
    coral: "text-coral-ink",
    cobalt: "text-cobalt-ink",
    success: "text-success-ink",
    warning: "text-warning-ink",
    danger: "text-destructive-ink",
    ink: "text-primary-foreground",
  }
  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex items-center gap-1.5">
        {Icon ? <Icon className="size-3.5 shrink-0 text-subtle" /> : null}
        <p className={cn("eyebrow truncate", tone === "ink" && "text-primary-foreground/60")}>{label}</p>
      </div>
      <p
        className={cn(
          "metric mt-2",
          size === "lg" ? "text-4xl sm:text-5xl" : "text-[1.75rem] sm:text-3xl",
          valueTones[tone]
        )}
      >
        {value}
      </p>
      {hint ? (
        <p
          className={cn(
            "mt-1.5 text-[0.8125rem] leading-5",
            tone === "ink" ? "text-primary-foreground/65" : "text-muted-foreground"
          )}
        >
          {hint}
        </p>
      ) : null}
    </div>
  )
}

/** Metrics on one rail, split by hairlines instead of a grid of identical boxes. */
export function MetricRail({
  children,
  className,
  columns = 3,
}: {
  children: React.ReactNode
  className?: string
  columns?: 2 | 3 | 4
}) {
  const cols = {
    2: "sm:grid-cols-2",
    3: "sm:grid-cols-2 lg:grid-cols-3",
    4: "sm:grid-cols-2 lg:grid-cols-4",
  }
  return (
    <div
      className={cn(
        "grid gap-px overflow-hidden rounded-xl border border-border bg-border",
        cols[columns],
        className
      )}
    >
      {children}
    </div>
  )
}

export function MetricRailItem({
  children,
  className,
  tone = "default",
}: {
  children: React.ReactNode
  className?: string
  tone?: "default" | "ink"
}) {
  return (
    <div className={cn("p-5", tone === "ink" ? "bg-primary" : "bg-card", className)}>{children}</div>
  )
}

/* ---------------------------------------------------------------------------
 * Feedback
 * ------------------------------------------------------------------------ */

const NOTICE_TONES = {
  info: {
    wrap: "border-info/20 bg-info-soft",
    icon: "text-info",
    Icon: InfoIcon,
  },
  warning: {
    wrap: "border-warning/25 bg-warning-soft",
    icon: "text-warning-ink",
    Icon: AlertTriangleIcon,
  },
  error: {
    wrap: "border-destructive/25 bg-destructive-soft",
    icon: "text-destructive",
    Icon: OctagonAlertIcon,
  },
  success: {
    wrap: "border-success/25 bg-success-soft",
    icon: "text-success",
    Icon: CheckCircle2Icon,
  },
} as const

export function Notice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: "info" | "warning" | "error" | "success"
  title?: string
  children: React.ReactNode
  className?: string
}) {
  const { wrap, icon, Icon } = NOTICE_TONES[tone]
  return (
    <div className={cn("flex gap-3 rounded-xl border px-4 py-3.5 text-sm", wrap, className)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", icon)} aria-hidden />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-medium text-foreground">{title}</p> : null}
        <div className={cn("leading-6", title ? "mt-0.5 text-muted-foreground" : "text-foreground")}>
          {children}
        </div>
      </div>
    </div>
  )
}

export function EmptyState({
  title,
  body,
  action,
  icon: Icon,
  className,
}: {
  title: string
  body: string
  action?: React.ReactNode
  icon?: LucideIcon
  className?: string
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-dashed border-border-strong bg-card px-6 py-14 text-center",
        className
      )}
    >
      {Icon ? (
        <span className="mx-auto mb-5 grid size-11 place-items-center rounded-xl bg-surface-sunken text-muted-foreground">
          <Icon className="size-5" />
        </span>
      ) : null}
      <h2 className="text-xl sm:text-2xl">{title}</h2>
      <p className="mx-auto mt-2.5 max-w-md text-sm leading-6 text-muted-foreground">{body}</p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-surface-sunken", className)} />
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent",
        className
      )}
      aria-hidden
    />
  )
}

/* ---------------------------------------------------------------------------
 * Data display
 * ------------------------------------------------------------------------ */

export type BarTone = "ink" | "coral" | "cobalt" | "teal" | "amber"

const BAR_TONES: Record<BarTone, string> = {
  ink: "bg-chart-1",
  coral: "bg-chart-2",
  cobalt: "bg-chart-3",
  teal: "bg-chart-4",
  amber: "bg-chart-5",
}

const DOT_TONES: Record<BarTone, string> = BAR_TONES

/** Horizontal 100% stacked bar with a keyed legend. */
export function ShareBar({
  items,
  className,
  legend = true,
}: {
  items: { label: string; percent: number; detail?: string; tone?: BarTone }[]
  className?: string
  legend?: boolean
}) {
  const toneFor = (item: { tone?: BarTone }, index: number) =>
    item.tone ?? (["ink", "coral", "cobalt", "teal", "amber"] as BarTone[])[index % 5]
  return (
    <div className={className}>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-surface-sunken">
        {items.map((item, index) => (
          <div
            key={item.label}
            className={cn("first:rounded-l-full last:rounded-r-full", BAR_TONES[toneFor(item, index)])}
            style={{ width: `${Math.max(item.percent, 0)}%` }}
            title={`${item.label} ${item.percent}%`}
          />
        ))}
      </div>
      {legend ? (
        <ul className="mt-4 grid grid-cols-1 gap-3">
          {items.map((item, index) => (
            <li key={item.label} className="flex items-baseline gap-3 text-sm">
              <span
                className={cn(
                  "mt-1.5 size-2 shrink-0 rounded-full",
                  DOT_TONES[toneFor(item, index)]
                )}
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{item.label}</span>
                {item.detail ? (
                  <span className="block text-[0.8125rem] leading-5 text-muted-foreground">{item.detail}</span>
                ) : null}
              </span>
              <span className="num shrink-0 font-medium">{item.percent}%</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

/** Single-value progress track. */
export function Meter({
  value,
  tone = "ink",
  className,
  label,
}: {
  value: number
  tone?: BarTone
  className?: string
  label?: string
}) {
  const clamped = Math.min(100, Math.max(0, value))
  return (
    <div
      className={cn("h-1.5 overflow-hidden rounded-full bg-surface-sunken", className)}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500 ease-out", BAR_TONES[tone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}

/** Label/value pairs on hairlines. Replaces stacks of tiny bordered boxes. */
export function DataList({
  items,
  className,
  columns = 1,
}: {
  items: { label: React.ReactNode; value: React.ReactNode }[]
  className?: string
  columns?: 1 | 2
}) {
  return (
    <dl className={cn("grid", columns === 2 && "sm:grid-cols-2 sm:gap-x-10", className)}>
      {items.map((item, index) => (
        <div
          key={index}
          className="flex items-baseline justify-between gap-6 border-b border-border py-2.5 last:border-b-0 sm:last:border-b"
        >
          <dt className="text-[0.8125rem] text-muted-foreground">{item.label}</dt>
          <dd className="num text-right text-[0.8125rem] font-medium">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function StatusDot({ tone = "ink", className }: { tone?: BarTone | "muted"; className?: string }) {
  return (
    <span
      className={cn(
        "size-1.5 shrink-0 rounded-full",
        tone === "muted" ? "bg-subtle" : DOT_TONES[tone],
        className
      )}
      aria-hidden
    />
  )
}

/* ---------------------------------------------------------------------------
 * Disclosure
 * ------------------------------------------------------------------------ */

/** Native details/summary so reasoning sections expand without client state. */
export function Disclosure({
  title,
  hint,
  children,
  defaultOpen = false,
  className,
}: {
  title: React.ReactNode
  hint?: React.ReactNode
  children: React.ReactNode
  defaultOpen?: boolean
  className?: string
}) {
  return (
    <details
      open={defaultOpen}
      className={cn("group rounded-xl border border-border bg-card open:shadow-sm", className)}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-5 py-4 transition-colors duration-150 hover:bg-muted/60 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-display text-base font-semibold tracking-[-0.015em]">{title}</span>
          {hint ? <span className="mt-0.5 block text-[0.8125rem] text-muted-foreground">{hint}</span> : null}
        </span>
        <ChevronDownIcon className="size-4 shrink-0 text-subtle transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="border-t border-border px-5 py-5">{children}</div>
    </details>
  )
}

/* ---------------------------------------------------------------------------
 * Form controls
 * ------------------------------------------------------------------------ */

export function Field({
  label,
  hint,
  children,
  className,
  optional,
}: {
  label: React.ReactNode
  hint?: React.ReactNode
  children: React.ReactNode
  className?: string
  optional?: boolean
}) {
  return (
    <label className={cn("grid gap-2", className)}>
      <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-[0.8125rem] leading-5 font-medium">{label}</span>
        {optional ? <span className="text-xs text-subtle">Optional</span> : null}
      </span>
      {children}
      {hint ? <span className="text-xs leading-5 text-muted-foreground">{hint}</span> : null}
    </label>
  )
}

export function Chips({
  options,
  value,
  onChange,
  className,
}: {
  options: string[]
  value: string[]
  onChange: (next: string[]) => void
  className?: string
}) {
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {options.map((option) => {
        const on = value.includes(option)
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((item) => item !== option) : [...value, option])}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-[0.8125rem] font-medium transition-[background-color,border-color,color] duration-150 focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none",
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground"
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
  className,
}: {
  options: { id: string; label: string; hint?: string }[]
  value: string
  onChange: (next: string) => void
  className?: string
}) {
  return (
    <div className={cn("grid gap-2.5 sm:grid-cols-2", className)}>
      {options.map((option) => {
        const on = value === option.id
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(option.id)}
            className={cn(
              "group relative rounded-xl border p-4 text-left transition-[background-color,border-color,box-shadow] duration-150 focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none",
              on
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-surface hover:border-border-strong hover:bg-muted"
            )}
          >
            <span className="block text-sm font-medium">{option.label}</span>
            {option.hint ? (
              <span
                className={cn(
                  "mt-1 block text-xs leading-5",
                  on ? "text-primary-foreground/70" : "text-muted-foreground"
                )}
              >
                {option.hint}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

/** Two-state toggle used for currency and count mode. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  ariaLabel,
}: {
  options: { id: T; label: string }[]
  value: T
  onChange: (next: T) => void
  className?: string
  ariaLabel?: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("inline-flex h-10 items-center gap-1 rounded-lg bg-surface-sunken p-1", className)}
    >
      {options.map((option) => {
        const on = value === option.id
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(option.id)}
            className={cn(
              "h-full rounded-md px-3.5 text-[0.8125rem] font-medium transition-[background-color,color,box-shadow] duration-150 focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none",
              on ? "bg-surface text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
