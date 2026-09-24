import { requireUser } from "@/lib/auth"
import { CREDITS_PER_CREATOR } from "@/lib/domain/constants"
import { creditSummary } from "@/lib/db/queries"
import { daysUntil, formatDateTime } from "@/lib/format"
import {
  Eyebrow,
  Metric,
  MetricRail,
  MetricRailItem,
  Notice,
  PageHeader,
  Section,
} from "@/components/camilot/bits"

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
    return (
      <Notice tone="error" title="Credit account missing">
        We could not find a credit balance for this account.
      </Notice>
    )
  }
  const expired = new Date(account.cycleEnd).getTime() < new Date().getTime()
  const creatorsLeft = Math.floor(account.balance / CREDITS_PER_CREATOR)
  const remainingPercent = account.allowance > 0 ? Math.round((account.balance / account.allowance) * 100) : 0

  return (
    <div className="grid grid-cols-1 max-w-4xl gap-10">
      <PageHeader
        eyebrow="Credits"
        title="Activation budget"
        description={`Browsing is free. Activating a creator costs ${CREDITS_PER_CREATOR} credits. The free allowance is ${account.allowance} every 30 days, and unused credits do not roll over.`}
      />

      {account.balance < CREDITS_PER_CREATOR ? (
        <Notice tone="warning" title={expired ? "Credits expired" : "No credits remaining"}>
          You cannot activate another creator until the cycle resets on {formatDateTime(account.cycleEnd)}.
          Payment for extra credits is not part of this version.
        </Notice>
      ) : null}

      <div className="grid grid-cols-1 gap-6">
        <div className="rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8">
          <Eyebrow className="text-primary-foreground/55">Remaining this cycle</Eyebrow>
          <p className="metric mt-3 text-5xl sm:text-6xl">{account.balance}</p>
          <p className="mt-2 text-sm text-primary-foreground/70">
            of {account.allowance} · enough for {creatorsLeft} more activation{creatorsLeft === 1 ? "" : "s"}
          </p>
          <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-coral transition-[width] duration-700"
              style={{ width: `${Math.min(100, Math.max(0, remainingPercent))}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-primary-foreground/60">
            Resets {formatDateTime(account.cycleEnd)} · {daysUntil(account.cycleEnd)} days away
          </p>
        </div>

        <MetricRail columns={3}>
          <MetricRailItem>
            <Metric label="Used this cycle" value={account.usedThisCycle} hint="Creator activations" />
          </MetricRailItem>
          <MetricRailItem>
            <Metric
              label="Creators you can activate"
              value={creatorsLeft}
              hint={`${CREDITS_PER_CREATOR} credits each`}
            />
          </MetricRailItem>
          <MetricRailItem>
            <Metric
              label="Cycle resets in"
              value={`${daysUntil(account.cycleEnd)}d`}
              hint="Unused credits do not roll over"
            />
          </MetricRailItem>
        </MetricRail>
      </div>

      <Section eyebrow="Ledger" title="History" description="Transactions are append-only.">
        {data.transactions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No transactions yet.</p>
        ) : (
          <ul className="grid grid-cols-1">
            {data.transactions.map((transaction) => (
              <li
                key={transaction.id}
                className="grid grid-cols-1 gap-2 border-b border-border py-3.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-6"
              >
                <div className="min-w-0">
                  <p className="text-[0.8125rem] font-medium">
                    {REASONS[transaction.reason] ?? transaction.reason}
                  </p>
                  {transaction.note ? (
                    <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{transaction.note}</p>
                  ) : null}
                  <p className="mt-0.5 text-xs text-subtle">{formatDateTime(transaction.createdAt)}</p>
                </div>
                <div className="text-left sm:text-right">
                  <p
                    className={
                      transaction.amount < 0
                        ? "num text-[0.8125rem] font-semibold text-destructive-ink"
                        : "num text-[0.8125rem] font-semibold text-success-ink"
                    }
                  >
                    {transaction.amount > 0 ? "+" : ""}
                    {transaction.amount}
                  </p>
                  <p className="num mt-0.5 text-xs text-muted-foreground">
                    balance {transaction.balanceAfter}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
