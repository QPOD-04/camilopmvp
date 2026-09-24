import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-24 w-full rounded-lg border border-input bg-surface px-2.75 py-2.25 text-sm leading-6 text-foreground shadow-2xs transition-[border-color,box-shadow,background-color] duration-150 outline-none",
        "placeholder:text-subtle selection:bg-primary selection:text-primary-foreground",
        "hover:not-disabled:not-focus:border-border-strong",
        "focus:border-ring focus:ring-3 focus:ring-ring/18",
        "disabled:cursor-not-allowed disabled:bg-surface-sunken disabled:text-subtle",
        "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/18",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
