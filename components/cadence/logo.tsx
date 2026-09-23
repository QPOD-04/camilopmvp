import Link from "next/link"

export function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} prefetch={false} className={`flex items-center gap-2 ${light ? "text-primary-foreground" : "text-foreground"}`}>
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-sm text-primary-foreground">C</span>
      <span className="font-heading text-2xl leading-none tracking-tight">Cadence</span>
    </Link>
  )
}
