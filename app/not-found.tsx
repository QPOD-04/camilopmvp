import Link from "next/link"
import { APP_NAME } from "@/lib/domain/constants"
import { Eyebrow } from "@/components/camilot/bits"
import { Logo } from "@/components/camilot/logo"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <main className="mx-auto grid grid-cols-1 min-h-screen max-w-lg content-center px-5">
      <Logo href="/" height={26} />
      <Eyebrow className="mt-12">Error 404</Eyebrow>
      <h1 className="mt-2.5 text-[2rem] leading-tight sm:text-[2.5rem]">That page is not here</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        The link may be old, or the campaign may belong to another account.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button nativeButton={false} render={<Link href="/dashboard" />}>
          Go to dashboard
        </Button>
        <Button nativeButton={false} variant="ghost" render={<Link href="/" />}>
          Back to {APP_NAME}
        </Button>
      </div>
    </main>
  )
}
