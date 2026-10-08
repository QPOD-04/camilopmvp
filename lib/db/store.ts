import { hashSync } from "bcryptjs"
import fs from "fs"
import path from "path"
import { FREE_MONTHLY_CREDITS } from "@/lib/domain/constants"
import type { CreditAccount, Database, Plan, User } from "@/lib/domain/types"
import { buildSeedCreators } from "@/lib/creators/seed-data"
import { initialCycle, rollCycle } from "@/lib/credits/logic"
import { supabaseReady } from "@/lib/db/provider"
import { loadRemote, saveRemote } from "@/lib/db/remote"
import { createSupabaseServer } from "@/lib/supabase/server"

const DATA_DIR = path.join(process.cwd(), "data")
const DB_PATH = path.join(DATA_DIR, "db.json")

function emptyDatabase(): Database {
  return {
    users: [],
    sessions: [],
    passwordResets: [],
    brands: [],
    campaigns: [],
    creators: [],
    creatorMetrics: [],
    creatorTags: [],
    campaignCreators: [],
    savedCreators: [],
    plans: [],
    creditAccounts: [],
    creditTransactions: [],
    managedRequests: [],
    adminNotes: [],
  }
}

function seed(db: Database) {
  let changed = false
  if (!db.plans.some((plan) => plan.id === "free")) {
    const free: Plan = {
      id: "free",
      name: "Free",
      monthlyCredits: FREE_MONTHLY_CREDITS,
      priceMonthly: null,
      currency: null,
      billingProvider: null,
      active: true,
      description: "100 credits every 30 days. One creator activation costs 10 credits. Unused credits expire.",
    }
    const studio: Plan = {
      id: "studio",
      name: "Studio",
      monthlyCredits: 400,
      priceMonthly: null,
      currency: "USD",
      billingProvider: null,
      active: false,
      description: "Reserved plan shape for a future paid subscription. Billing is not connected.",
    }
    db.plans.push(free, studio)
    changed = true
  }
  // Local file mode only. An admin is seeded only when both variables are set, so no
  // shared default credentials exist anywhere in the code.
  const adminEmail = process.env.LOCAL_ADMIN_EMAIL?.trim().toLowerCase()
  const adminPassword = process.env.LOCAL_ADMIN_PASSWORD
  if (adminEmail && adminPassword && !db.users.some((user) => user.role === "admin")) {
    const now = new Date()
    const user: User = {
      id: "user_admin",
      name: "Camilot Admin",
      email: adminEmail,
      passwordHash: hashSync(adminPassword, 10),
      companyName: "Camilot",
      role: "admin",
      createdAt: now.toISOString(),
      onboardingComplete: true,
      onboardingStatus: "completed",
      onboardingStep: 1,
      onboardingCompletedAt: now.toISOString(),
      creatorLinkStatus: null,
    }
    db.users.push(user)
    grantAccount(db, user.id, "free", now, "signup_grant", "Opening credit grant for the admin account.")
    changed = true
  }
  if (db.creators.length === 0) {
    const seeded = buildSeedCreators()
    db.creators.push(...seeded.creators)
    db.creatorMetrics.push(...seeded.creatorMetrics)
    db.creatorTags.push(...seeded.creatorTags)
    changed = true
  }
  return changed
}

export function grantAccount(
  db: Database,
  userId: string,
  planId: string,
  now: Date,
  reason: "signup_grant" | "cycle_grant",
  note: string
) {
  const plan = db.plans.find((item) => item.id === planId) ?? db.plans.find((item) => item.id === "free")
  const allowance = plan?.monthlyCredits ?? FREE_MONTHLY_CREDITS
  const cycle = initialCycle(now, allowance)
  const account: CreditAccount = {
    id: crypto.randomUUID(),
    userId,
    planId: plan?.id ?? "free",
    ...cycle,
    updatedAt: now.toISOString(),
  }
  db.creditAccounts.push(account)
  db.creditTransactions.push({
    id: crypto.randomUUID(),
    userId,
    accountId: account.id,
    campaignId: null,
    creatorId: null,
    amount: allowance,
    balanceAfter: allowance,
    reason,
    note,
    createdAt: now.toISOString(),
  })
  return account
}

function syncCredits(db: Database, now = new Date()) {
  let changed = false
  for (const account of db.creditAccounts) {
    const rolled = rollCycle(account, now)
    if (!rolled.changed) continue
    changed = true
    account.balance = rolled.account.balance
    account.usedThisCycle = rolled.account.usedThisCycle
    account.cycleStart = rolled.account.cycleStart
    account.cycleEnd = rolled.account.cycleEnd
    account.updatedAt = now.toISOString()
    for (const event of rolled.events) {
      db.creditTransactions.push({
        id: crypto.randomUUID(),
        userId: account.userId,
        accountId: account.id,
        campaignId: null,
        creatorId: null,
        amount: event.amount,
        balanceAfter: event.balanceAfter,
        reason: event.reason,
        note: event.note,
        createdAt: now.toISOString(),
      })
    }
  }
  return changed
}

// Credit balances are written only by database functions in Supabase mode.
async function refreshRemoteCredits() {
  const supabase = await createSupabaseServer()
  if (!supabase) return
  const result = await supabase.rpc("refresh_my_credits")
  if (result.error) console.error("[credits] refresh failed", result.error.message)
}

function readFromDisk(): Database {
  if (!fs.existsSync(DB_PATH)) return emptyDatabase()
  const raw = fs.readFileSync(DB_PATH, "utf8")
  const parsed = JSON.parse(raw) as Database
  return { ...emptyDatabase(), ...parsed }
}

function writeToDisk(db: Database) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const temporary = `${DB_PATH}.tmp`
  fs.writeFileSync(temporary, JSON.stringify(db))
  fs.renameSync(temporary, DB_PATH)
}

function loadLocal() {
  const db = readFromDisk()
  const seeded = seed(db)
  const creditsChanged = syncCredits(db)
  if (seeded || creditsChanged || !fs.existsSync(DB_PATH)) writeToDisk(db)
  return db
}

async function readDatabase() {
  if (await supabaseReady()) {
    await refreshRemoteCredits()
    return loadRemote()
  }
  return loadLocal()
}

let chain: Promise<unknown> = Promise.resolve()

export function updateDb<T>(fn: (db: Database) => T): Promise<T> {
  const run = chain.then(async () => {
    if (await supabaseReady()) {
      const db = await readDatabase()
      const before = structuredClone(db)
      const result = await fn(db)
      await saveRemote(before, db)
      return result
    }
    const db = loadLocal()
    const result = await fn(db)
    writeToDisk(db)
    return result
  })
  chain = run.then(
    () => undefined,
    () => undefined
  )
  return run
}

export function viewDb<T>(fn: (db: Database) => T): Promise<T> {
  const run = chain.then(async () => fn(await readDatabase()))
  chain = run.then(
    () => undefined,
    () => undefined
  )
  return run
}
