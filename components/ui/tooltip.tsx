import { cn } from "cn"

/**
 * CSS-only tooltip. Reveals on hover and keyboard focus without any client
 * runtime, so it stays usable inside server components.
 */
function Tooltip({
  label,
  side = "top",
  className,
  children,
}: {
  label: string
  side?: "top" | "bottom"
  className?: string
  children: React.ReactNode
}) {
  return (
    <span data-slot="tooltip" className={cn("group/tooltip relative inline-flex", className)}>
      <span className="inline-flex focus-visible:outline-none" tabIndex={0} aria-describedby={undefined}>
        {children}
      </span>
      <span
        data-slot="tooltip-content"
        role="tooltip"
        className={cn(
          "pointer-events-none absolute left-1/2 z-50 w-max max-w-56 -translate-x-1/2 scale-95 rounded-md bg-primary px-2.5 py-1.5 text-xs leading-4 font-medium text-primary-foreground opacity-0 shadow-md transition-[opacity,transform,translate] duration-150",
          side === "top" ? "bottom-full mb-2" : "top-full mt-2",
          "group-hover/tooltip:scale-100 group-hover/tooltip:opacity-100 group-focus-within/tooltip:scale-100 group-focus-within/tooltip:opacity-100"
        )}
      >
        {label}
      </span>
    </span>
  )
}

export { Tooltip }
