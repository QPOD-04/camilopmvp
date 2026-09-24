"use client"

import Link from "next/link"
import { Eyebrow } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"

export default function RootError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto grid grid-cols-1 min-h-screen max-w-lg content-center px-5">
      <Eyebrow>Something broke</Eyebrow>
      <h1 className="mt-2.5 text-[2rem] leading-tight sm:text-[2.5rem]">That request failed</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {error.message || "The page could not be loaded. Nothing was saved."}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Button nativeButton={false} variant="ghost" render={<Link href="/signup" />}>
          Back to sign up
        </Button>
      </div>
    </main>
  )
}
