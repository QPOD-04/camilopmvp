import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { buildErrorCsv, parseCreatorCsv } from "@/lib/creators/import-parse"
import { buildImportPlan, executeImport } from "@/lib/db/admin-creators"

/**
 * Upload endpoint for the creator CSV, used for both the validate/preview step and the
 * confirmed import.
 *
 * A route handler rather than a server action because server actions cap the request body at
 * 1 MB by default, and a few thousand creators across seventy columns exceeds that.
 *
 * Preview and commit both parse the same uploaded file. Commit re-parses and re-plans rather
 * than trusting a client-held plan, so the browser cannot rewrite what gets written, and the
 * duplicate classification reflects the database as it is at the moment of the import.
 */

const MAX_BYTES = 25 * 1024 * 1024

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 })
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access only." }, { status: 403 })

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return NextResponse.json({ error: "Upload a CSV file." }, { status: 400 })
  }

  const mode = String(form.get("mode") ?? "analyze")
  const file = form.get("file")
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a CSV file first." }, { status: 400 })
  if (file.size === 0) return NextResponse.json({ error: "That file is empty." }, { status: 400 })
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "That file is larger than 25 MB. Split it and import in parts." }, { status: 413 })
  }

  const text = await file.text()
  const parsed = parseCreatorCsv(text)
  if (parsed.fatal) return NextResponse.json({ error: parsed.fatal }, { status: 400 })
  if (parsed.missingRequiredColumns.length) {
    return NextResponse.json(
      { error: `That file has no ${parsed.missingRequiredColumns.join(", ")} column. Start from the Camilot template.` },
      { status: 400 }
    )
  }

  try {
    const plan = await buildImportPlan(parsed)

    if (mode === "commit") {
      if (!plan.plans.length) {
        return NextResponse.json({ error: "Nothing in that file can be imported." }, { status: 400 })
      }
      const outcome = await executeImport(parsed, plan, { id: user.id, name: user.name }, file.name)
      return NextResponse.json({ ok: true, outcome })
    }

    // Preview payload: the first rows of each classification for the table, counts for the
    // summary, and the error CSV so it can be downloaded before committing anything.
    return NextResponse.json({
      ok: true,
      filename: file.name,
      totalRows: plan.totalRows,
      newCount: plan.newCount,
      updateCount: plan.updateCount,
      invalidCount: plan.invalidCount,
      unknownColumns: plan.unknownColumns,
      preview: plan.plans.slice(0, 50),
      issues: plan.issues.slice(0, 50).map((issue) => ({
        rowNumber: issue.rowNumber,
        creatorName: issue.creatorName,
        problem: issue.problem,
      })),
      errorCsv: plan.issues.length ? buildErrorCsv(parsed.headers, plan.issues) : null,
    })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "That import could not be processed." },
      { status: 500 }
    )
  }
}
