import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { importDetail } from "@/lib/db/admin-creators"
import { buildErrorCsv, type RowIssue } from "@/lib/creators/import-parse"

/** Rebuilds the error CSV for a finished import from the stored original rows. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 })
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access only." }, { status: 403 })

  const { id } = await params
  const detail = await importDetail(id)
  if (!detail) return NextResponse.json({ error: "No such import." }, { status: 404 })

  const issues: RowIssue[] = detail.issues.map((row) => ({
    rowNumber: Number(row.row_number),
    creatorName: (row.creator_name as string | null) ?? null,
    problem: String(row.problem ?? ""),
    cells: (row.raw as Record<string, string>) ?? {},
  }))
  // The stored rows carry the operator's original columns, so the header is taken from them
  // rather than from the current template.
  const headers = [...new Set(issues.flatMap((issue) => Object.keys(issue.cells)))]

  return new NextResponse(buildErrorCsv(headers, issues), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="camilot-import-errors-${id.slice(0, 8)}.csv"`,
      "cache-control": "no-store",
    },
  })
}
