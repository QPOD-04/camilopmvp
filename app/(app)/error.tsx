"use client"

import { Button } from "@/components/ui/button"

export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg rounded-3xl border border-border bg-card p-8">
      <h1 className="text-4xl">That request failed</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{error.message || "The page could not be loaded. Your data was not changed."}</p>
      <Button className="mt-6 h-10" onClick={reset}>Try again</Button>
    </div>
  )
}
