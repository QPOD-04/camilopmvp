import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { CREATOR_CSV_TEMPLATE, CSV_TEMPLATE_FILENAME } from "@/lib/creators/import-schema"

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 })
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access only." }, { status: 403 })

  return new NextResponse(CREATOR_CSV_TEMPLATE, {
    headers: {
      // The BOM keeps Excel in UTF-8 so non-Latin creator names survive a round trip.
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${CSV_TEMPLATE_FILENAME}"`,
      "cache-control": "no-store",
    },
  })
}
