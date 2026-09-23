import { unstable_rethrow } from "next/navigation"

export type ActionState = { ok: false; error: string } | { ok: true; message?: string } | null

export function failure(error: unknown, fallback = "Something went wrong. Try again."): { ok: false; error: string } {
  unstable_rethrow(error)
  return { ok: false, error: error instanceof Error ? error.message : fallback }
}
