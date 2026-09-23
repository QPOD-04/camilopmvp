import { CYCLE_DAYS, CREDITS_PER_CREATOR } from "@/lib/domain/constants"
import type { CreditReason } from "@/lib/domain/types"

export interface CycleAccount {
  balance: number
  allowance: number
  usedThisCycle: number
  cycleStart: string
  cycleEnd: string
}

export interface CycleEvent {
  reason: Extract<CreditReason, "cycle_reset_expire" | "cycle_grant">
  amount: number
  balanceAfter: number
  note: string
}

export function addDays(date: Date, days: number) {
  const next = new Date(date.getTime())
  next.setUTCDate(next.getUTCDate() + days)
  return next
}

export function initialCycle(now: Date, allowance: number) {
  return {
    balance: allowance,
    allowance,
    usedThisCycle: 0,
    cycleStart: now.toISOString(),
    cycleEnd: addDays(now, CYCLE_DAYS).toISOString(),
  }
}

/**
 * Unused credits expire at the cycle boundary. The new cycle grants the plan
 * allowance only — previous balance is not added on top.
 * If several cycles were missed, the account still receives a single grant.
 */
export function rollCycle(account: CycleAccount, now: Date) {
  if (now.getTime() < new Date(account.cycleEnd).getTime()) {
    return { changed: false as const, account, events: [] as CycleEvent[] }
  }

  const events: CycleEvent[] = []
  let balance = account.balance
  if (balance > 0) {
    events.push({
      reason: "cycle_reset_expire",
      amount: -balance,
      balanceAfter: 0,
      note: "Unused credits expired at the end of the 30-day cycle. They do not roll over.",
    })
    balance = 0
  }
  balance = account.allowance
  events.push({
    reason: "cycle_grant",
    amount: account.allowance,
    balanceAfter: balance,
    note: "Monthly credit allowance granted. Previous unused credits were not included.",
  })

  return {
    changed: true as const,
    account: {
      ...account,
      balance,
      usedThisCycle: 0,
      cycleStart: now.toISOString(),
      cycleEnd: addDays(now, CYCLE_DAYS).toISOString(),
    },
    events,
  }
}

export function planActivation(balance: number, creatorCount: number) {
  if (!Number.isInteger(creatorCount) || creatorCount < 1) {
    return { ok: false as const, error: "Select at least one creator to activate." }
  }
  const total = creatorCount * CREDITS_PER_CREATOR
  if (total > balance) {
    return {
      ok: false as const,
      error: `Activating ${creatorCount} creator${creatorCount === 1 ? "" : "s"} needs ${total} credits. You have ${balance}.`,
      total,
      remaining: balance,
    }
  }
  return {
    ok: true as const,
    total,
    remaining: balance - total,
    perCreator: CREDITS_PER_CREATOR,
  }
}
