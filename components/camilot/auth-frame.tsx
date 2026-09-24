import { CheckIcon } from "lucide-react"
import { APP_NAME, APP_POSITIONING, APP_PROMISE } from "@/lib/domain/constants"
import { Eyebrow } from "@/components/camilot/bits"
import { Logo } from "@/components/camilot/logo"

const PROOF = [
  "A full influencer strategy, not a creator list",
  "Creators scored against your brief, with the reason shown",
  "A seven-day path from shortlist approval to first post",
]

/** Shared split layout so login, signup and password screens read as one product. */
export function AuthFrame({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow?: string
  title: string
  description?: string
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <main className="grid grid-cols-1 min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Brand panel. Hidden on phones so the form gets the whole viewport. */}
      <aside className="relative hidden flex-col justify-between bg-primary p-12 text-primary-foreground lg:flex">
        <Logo href="/" light height={28} />
        <div>
          <Eyebrow className="text-primary-foreground/55">{APP_POSITIONING}</Eyebrow>
          <p className="mt-4 max-w-md font-display text-3xl leading-[1.15] font-semibold tracking-[-0.03em] xl:text-4xl">
            {APP_PROMISE}
          </p>
          <ul className="mt-10 grid grid-cols-1 gap-4">
            {PROOF.map((item) => (
              <li key={item} className="flex gap-3 text-sm leading-6 text-primary-foreground/80">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-coral/90">
                  <CheckIcon className="size-3 text-white" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-primary-foreground/45">
          © {new Date().getFullYear()} {APP_NAME}
        </p>
      </aside>

      <div className="flex flex-col justify-center px-5 py-12 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <div className="lg:hidden">
            <Logo href="/" height={26} />
          </div>
          {eyebrow ? <Eyebrow className="mt-10 lg:mt-0">{eyebrow}</Eyebrow> : null}
          <h1 className="mt-2.5 text-[1.75rem] leading-tight sm:text-[2rem]">{title}</h1>
          {description ? (
            <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{description}</p>
          ) : null}
          <div className="mt-8">{children}</div>
          {footer ? <div className="mt-8">{footer}</div> : null}
        </div>
      </div>
    </main>
  )
}
