import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-10 w-full min-w-0 rounded-lg border border-input bg-surface px-2.75 py-1 text-sm text-foreground shadow-2xs transition-[border-color,box-shadow,background-color] duration-150 outline-none",
        "file:mr-2 file:inline-flex file:h-7 file:rounded-md file:border-0 file:bg-secondary file:px-2 file:text-xs file:font-medium file:text-secondary-foreground",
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

export { Input }
