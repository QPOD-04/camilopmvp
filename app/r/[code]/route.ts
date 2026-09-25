import { NextResponse } from "next/server"
import { recordAffiliateClick } from "@/lib/product/affiliate"

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const url = new URL(request.url)
  const key = url.searchParams.get("k") ?? undefined
  const result = await recordAffiliateClick(code, key)
  if (!result.ok || !result.destination) {
    return NextResponse.json({ error: "Unknown tracking link." }, { status: 404 })
  }
  return NextResponse.redirect(result.destination, { status: 302 })
}
