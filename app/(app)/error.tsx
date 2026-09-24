"use client"

import { Eyebrow } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"

export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-8">
      <Eyebrow>Something broke</Eyebrow>
      <h1 className="mt-2.5 text-2xl sm:text-[1.75rem]">That request failed</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {error.message || "The page could not be loaded. Your data was not changed."}
      </p>
      <Button className="mt-7" onClick={reset}>
        Try again
      </Button>
    </div>
  )
}
