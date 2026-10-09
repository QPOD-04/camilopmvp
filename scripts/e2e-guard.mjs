import { randomBytes } from "crypto"

// The production project. Browser tests create real accounts, so they must never run
// against it. Every test account created here before this guard existed came from
// running these scripts against a local server that fell back to production.
const PRODUCTION_REF = "ygefoklymcttjazftmkq"

/**
 * Refuses to run unless the shell explicitly points at a non-production Supabase
 * project. Start the server under test from the same shell, so the app and the test
 * use the same project.
 */
export function assertSafeTarget() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
  if (!url) {
    throw new Error(
      "Set NEXT_PUBLIC_SUPABASE_URL (and NEXT_PUBLIC_SUPABASE_ANON_KEY) to a test Supabase project, " +
        "then start the server and run the tests from that shell. Without it the app falls back to production."
    )
  }
  if (url.includes(PRODUCTION_REF)) {
    throw new Error("Refusing to run browser tests against the production Supabase project.")
  }
}

/** A fresh password per run, so test accounts never share a known password. */
export const testPassword = `t-${randomBytes(18).toString("base64url")}`
