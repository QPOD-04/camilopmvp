import Link from "next/link"

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-screen max-w-lg content-center px-5">
      <h1 className="text-5xl">That page is not here</h1>
      <p className="mt-3 text-sm text-muted-foreground">The link may be old, or the campaign may belong to another account.</p>
      <Link href="/" className="mt-6 text-sm underline">Back to Camilot</Link>
    </main>
  )
}
