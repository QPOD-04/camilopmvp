"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Notice, Spinner } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"

type Result = { ok: true } | { ok: false; error: string }

export function ActionForm({
  action,
  children,
  label,
  variant = "default",
  className,
}: {
  action: (formData: FormData) => Promise<Result>
  children?: React.ReactNode
  label: string
  variant?: "default" | "brand" | "outline" | "secondary"
  className?: string
}) {
  const router = useRouter()
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  return (
    <form
      className={className ?? "grid gap-3"}
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        start(async () => {
          setError("")
          const result = await action(data)
          if (!result.ok) setError(result.error)
          else router.refresh()
        })
      }}
    >
      {children}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button type="submit" variant={variant} disabled={pending}>
        {pending ? <Spinner /> : null}
        {label}
      </Button>
    </form>
  )
}

export function ActionButton({
  label,
  action,
  variant = "outline",
}: {
  label: string
  action: () => Promise<Result>
  variant?: "default" | "brand" | "outline" | "secondary" | "destructive"
}) {
  const router = useRouter()
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  return (
    <div className="grid gap-2">
      <Button
        type="button"
        variant={variant}
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError("")
            const result = await action()
            if (!result.ok) setError(result.error)
            else router.refresh()
          })
        }
      >
        {pending ? <Spinner /> : null}
        {label}
      </Button>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
