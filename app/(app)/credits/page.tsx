import { requireUser } from "@/lib/auth"
import { CREDITS_PER_CREATOR } from "@/lib/domain/constants"
import { creditSummary } from "@/lib/db/queries"
import { daysUntil, formatDateTime } from "@/lib/format"
import { Notice } from "@/components/camilot/bits"

const REASONS: Record<string, string> = {
  signup_grant: "Opening allowance",
  cycle_reset_expire: "Expired unused credits",
  cycle_grant: "New cycle allowance",
  creator_activation: "Creator activation",
  admin_adjustment: "Adjustment",
}

export const metadata = { title: "Credits" }

export default async function CreditsPage() {
  const user = await requireUser()
  const data = await creditSummary(user.id)
  const account = data.account
  if (!account) {
    return <Notice tone="error" title="Credit account missing">We could not find a credit balance for this account.</Notice>
  }
  const expired = new Date(account.cycleEnd).getTime() < new Date().getTime()
  const creatorsLeft = Math.floor(account.balance / CREDITS_PER_CREATOR)
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div>
        <h1 className="text-4xl">Credits</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Browsing is free. Activating a creator costs {CREDITS_PER_CREATOR} credits. The free allowance is {account.allowance} every 30 days, and unused credits do not roll over.
        </p>
      </div>
      {account.balance < CREDITS_PER_CREATOR ? (
        <Notice tone="warning" title={expired ? "Credits expired" : "No credits remaining"}>
          You cannot activate another creator until the cycle resets on {formatDateTime(account.cycleEnd)}. Payment for extra credits is not part of this version.
        </Notice>
      ) : null}
      <section className="grid gap-3 sm:grid-cols-2">
        {[
          ["Remaining", String(account.balance)],
          ["Used this cycle", String(account.usedThisCycle)],
          ["Creators you can still activate", String(creatorsLeft)],
          ["Resets", `${formatDateTime(account.cycleEnd)} · ${daysUntil(account.cycleEnd)} days`],
        ].map(([label, value]) => (
          <article key={label} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl">{value}</p>
          </article>
        ))}
      </section>
      <section>
        <h2 className="text-2xl">History</h2>
        <p className="mt-1 text-sm text-muted-foreground">Transactions are append-only.</p>
        <ul className="mt-4 divide-y divide-border rounded-2xl border border-border bg-card">
          {data.transactions.map((transaction) => (
            <li key={transaction.id} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[1fr_auto]">
              <div>
                <p>{REASONS[transaction.reason] ?? transaction.reason}</p>
                <p className="text-muted-foreground">{transaction.note}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(transaction.createdAt)}</p>
              </div>
              <p className={transaction.amount < 0 ? "text-destructive" : "text-pine"}>
                {transaction.amount > 0 ? "+" : ""}{transaction.amount} · balance {transaction.balanceAfter}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
