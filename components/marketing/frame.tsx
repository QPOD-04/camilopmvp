import Link from "next/link"
import { Logo } from "@/components/camilot/logo"
import { APP_NAME, APP_POSITIONING } from "@/lib/domain/constants"

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5">
      <Logo />
      <nav className="flex items-center gap-4 text-sm">
        <Link href="/#how" className="hidden sm:inline">How it works</Link>
        <Link href="/#modes" className="hidden sm:inline">Self-serve or managed</Link>
        <Link href="/login">Log in</Link>
        <Link href="/signup" className="rounded-full bg-primary px-4 py-2 text-primary-foreground">Start a campaign</Link>
      </nav>
    </header>
  )
}

const LEGAL = [
  ["/privacy", "Privacy"],
  ["/terms", "Terms"],
  ["/cookies", "Cookies"],
  ["/refunds", "Refunds"],
  ["/creator-terms", "Creator terms"],
  ["/payments", "Payments"],
]

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-5 py-10 md:grid-cols-[1.4fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
            {APP_POSITIONING} Influencer marketing strategy, creator shortlists, and a path to a first video within seven days of approval.
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {LEGAL.map(([href, label]) => (
              <Link key={href} href={href} className="text-muted-foreground underline-offset-4 hover:underline">{label}</Link>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} {APP_NAME}</p>
        </div>
      </div>
    </footer>
  )
}

export function LegalDocument({ title }: { title: string }) {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 py-16">
        <p className="text-sm text-muted-foreground">Placeholder</p>
        <h1 className="mt-2 text-5xl">{title}</h1>
        <p className="mt-6 text-lg leading-8">Policy content will be added before public launch.</p>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          This page is a route so the footer has somewhere to land. It is not legal advice and it does not claim any compliance status.
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}
