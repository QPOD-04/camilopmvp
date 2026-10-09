import { timingSafeEqual } from "crypto"
import { NextResponse } from "next/server"
import { createSupabaseAdmin } from "@/lib/supabase/admin"
import { recordAffiliateConversion } from "@/lib/product/affiliate"

// Constant-time comparison so the secret cannot be guessed from response timing.
function sameSecret(given: string | null | undefined, expected: string) {
  const a = Buffer.from(given ?? "")
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const secret = process.env.AFFILIATE_WEBHOOK_SECRET
  const header = request.headers.get("x-camilot-secret") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!secret) {
    return NextResponse.json(
      { error: "Affiliate conversions require AFFILIATE_WEBHOOK_SECRET. No conversion was stored." },
      { status: 503 }
    )
  }
  if (!sameSecret(header, secret)) {
    return NextResponse.json({ error: "Invalid webhook secret." }, { status: 401 })
  }
  const body = (await request.json().catch(() => null)) as {
    code?: string
    kind?: "registration" | "install" | "sale"
    revenue?: number
    idempotencyKey?: string
  } | null
  if (!body?.code || !body.kind || !body.idempotencyKey) {
    return NextResponse.json({ error: "code, kind, and idempotencyKey are required." }, { status: 400 })
  }
  // Webhook calls have no signed-in user; the log is written with the service role.
  const supabase = createSupabaseAdmin()
  if (supabase) {
    await supabase.from("webhook_events").insert({
      provider: "affiliate",
      event_type: body.kind,
      idempotency_key: `wh-${body.idempotencyKey}`,
      signature_valid: true,
      payload: body,
    })
  }
  try {
    const result = await recordAffiliateConversion({
      code: body.code,
      kind: body.kind,
      revenue: body.revenue ?? null,
      idempotencyKey: body.idempotencyKey,
    })
    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Conversion failed." }, { status: 400 })
  }
}
