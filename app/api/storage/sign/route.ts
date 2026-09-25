import { NextResponse } from "next/server"
import { requireUser } from "@/lib/auth"
import { createSupabaseServer } from "@/lib/supabase/server"

const ALLOWED = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "text/plain",
])

export async function POST(request: Request) {
  const user = await requireUser()
  const body = (await request.json().catch(() => null)) as { filename?: string; contentType?: string; bytes?: number } | null
  if (!body?.filename || !body.contentType) {
    return NextResponse.json({ error: "filename and contentType are required." }, { status: 400 })
  }
  if (!ALLOWED.has(body.contentType)) {
    return NextResponse.json({ error: "That file type is not allowed." }, { status: 400 })
  }
  if (body.bytes && body.bytes > 100 * 1024 * 1024) {
    return NextResponse.json({ error: "Files must be 100MB or smaller." }, { status: 400 })
  }
  const supabase = await createSupabaseServer()
  if (!supabase) return NextResponse.json({ error: "Storage is not configured." }, { status: 503 })
  const safe = body.filename.replace(/[^\w.\-]+/g, "-")
  const path = `${user.id}/${Date.now()}-${safe}`
  const signed = await supabase.storage.from("campaign-assets").createSignedUploadUrl(path)
  if (signed.error) {
    return NextResponse.json({ error: "Could not create an upload URL.", detail: signed.error.message }, { status: 400 })
  }
  return NextResponse.json({ path, token: signed.data.token, signedUrl: signed.data.signedUrl })
}
