import { createHandoff } from "@/lib/auth/handoff"
import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { access_token?: string } | null
  const token = body?.access_token
  if (!token) return NextResponse.json({ ok: false }, { status: 400 })
  return NextResponse.json({ code: createHandoff(token) })
}
