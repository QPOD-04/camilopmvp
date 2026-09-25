import { NextResponse } from "next/server"
import { requireUser } from "@/lib/auth"
import { createSupabaseServer } from "@/lib/supabase/server"
import { productDb } from "@/lib/product/core"

export async function GET(request: Request) {
  const user = await requireUser()
  const path = new URL(request.url).searchParams.get("path")
  if (!path) return NextResponse.json({ error: "path is required." }, { status: 400 })
  const supabase = await createSupabaseServer()
  if (!supabase) return NextResponse.json({ error: "Storage is not configured." }, { status: 503 })
  const owner = path.split("/")[0]
  if (owner !== user.id && user.role !== "admin") {
    const db = await productDb()
    const submission = await db.from("content_submissions").select("campaign_id").eq("storage_path", path).maybeSingle()
    const clip = await db.from("clipping_submissions").select("job_id").eq("storage_path", path).maybeSingle()
    if (!submission.data && !clip.data) {
      return NextResponse.json({ error: "Not allowed." }, { status: 403 })
    }
  }
  const signed = await supabase.storage.from("campaign-assets").createSignedUrl(path, 60)
  if (signed.error || !signed.data?.signedUrl) {
    return NextResponse.json({ error: "Could not sign that file." }, { status: 400 })
  }
  return NextResponse.json({ url: signed.data.signedUrl })
}
