"use client"

import Link from "next/link"

export default function RootError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-screen max-w-lg content-center px-5">
      <h1 className="text-4xl">That request failed</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {error.message || "The page could not be loaded. Nothing was saved."}
      </p>
      <div className="mt-6 flex gap-4 text-sm">
        <button type="button" className="underline" onClick={reset}>
          Try again
        </button>
        <Link href="/dashboard" className="underline">
          Back to the workspace
        </Link>
      </div>
    </main>
  )
}
