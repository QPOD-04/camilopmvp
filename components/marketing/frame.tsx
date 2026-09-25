import Link from "next/link"
import { Logo } from "@/components/camilot/logo"
import { Eyebrow } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { APP_NAME, APP_POSITIONING } from "@/lib/domain/constants"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-6 px-5 py-4 sm:px-8">
        <Logo height={26} />
        <nav className="flex items-center gap-2 sm:gap-6">
          <Link
            href="/#how"
            className="hidden text-[0.8125rem] font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline"
          >
            How it works
          </Link>
          <Link
            href="/#strategy"
            className="hidden text-[0.8125rem] font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline"
          >
            The strategy
          </Link>
          <Link
            href="/#modes"
            className="hidden text-[0.8125rem] font-medium text-muted-foreground transition-colors hover:text-foreground lg:inline"
          >
            Self-serve or managed
          </Link>
          <Button nativeButton={false} variant="ghost" size="sm" render={<Link href="/login" />}>
            Log in
          </Button>
          <Button nativeButton={false} variant="outline" size="sm" className="hidden sm:inline-flex" render={<Link href="/signup?type=creator" />}>
            I’m a Creator
          </Button>
          <Button nativeButton={false} size="sm" render={<Link href="/signup?type=brand" />}>
            I’m a Brand
          </Button>
        </nav>
      </div>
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
      <div className="mx-auto grid grid-cols-1 w-full max-w-6xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <Logo height={26} />
          <p className="mt-4 max-w-sm text-sm leading-6 text-muted-foreground">
            {APP_POSITIONING} Influencer marketing strategy, creator shortlists, and a path to a first video
            within seven days of approval.
          </p>
        </div>
        <div className="flex flex-col gap-5">
          <Eyebrow>Legal</Eyebrow>
          <div className="flex flex-wrap gap-x-5 gap-y-2.5 text-[0.8125rem]">
            {LEGAL.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
              >
                {label}
              </Link>
            ))}
          </div>
          <p className="text-xs text-subtle">
            © {new Date().getFullYear()} {APP_NAME}
          </p>
        </div>
      </div>
    </footer>
  )
}

export function LegalDocument({ title }: { title: string }) {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 py-20 sm:px-8">
        <Eyebrow>Placeholder</Eyebrow>
        <h1 className="mt-2.5 text-[2rem] leading-tight sm:text-[2.75rem]">{title}</h1>
        <p className="mt-6 text-lg leading-8">Policy content will be added before public launch.</p>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          This page is a route so the footer has somewhere to land. It is not legal advice and it does not
          claim any compliance status.
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}
