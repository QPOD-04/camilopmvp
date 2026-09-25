"use client"

import { useRef, useState } from "react"
import {
  AlertTriangleIcon,
  CheckIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  RefreshCwIcon,
  UploadIcon,
  XIcon,
} from "lucide-react"
import { cn } from "cn"
import { Notice, Panel, Spinner } from "@/components/camilot/bits"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { NO_VALUE, showNumber } from "@/lib/admin/display"

/**
 * The creator import workflow: template, upload, validate, preview, confirm, import.
 *
 * The file never leaves the browser until the operator uploads it, and the upload is analysed
 * without writing anything. Confirming re-sends the same file; the server re-parses and
 * re-plans rather than trusting anything shown here, so what is written is always the server's
 * own reading of the file against the database as it stands at that moment.
 */

type PreviewRow = {
  rowNumber: number
  action: "new" | "update"
  name: string
  creatorCode: string | null
  matchedBy: "creator_code" | "email" | "platform_handle" | null
  platforms: string[]
}

type Issue = { rowNumber: number; creatorName: string; problem: string }

type Analysis = {
  filename: string
  totalRows: number
  newCount: number
  updateCount: number
  invalidCount: number
  unknownColumns: string[]
  preview: PreviewRow[]
  issues: Issue[]
  errorCsv: string | null
}

type Outcome = {
  importId: string
  totalRows: number
  created: number
  updated: number
  invalid: number
  skipped: number
}

const MATCHED_LABEL: Record<string, string> = {
  creator_code: "Matched on creator code",
  email: "Matched on email",
  platform_handle: "Matched on platform channel",
}

const STEPS = [
  "Download template",
  "Upload CSV",
  "Validate",
  "Preview",
  "Confirm",
  "Import",
]

function StepRail({ current }: { current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2.5 text-[0.8125rem]">
      {STEPS.map((step, index) => {
        const done = index < current
        const active = index === current
        return (
          <li key={step} className="flex items-center gap-2">
            <span
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-full border text-[0.6875rem] font-semibold",
                done && "border-success bg-success-soft text-success-ink",
                active && "border-coral bg-coral-soft text-coral-ink",
                !done && !active && "border-border text-subtle"
              )}
            >
              {done ? <CheckIcon className="size-3" /> : index + 1}
            </span>
            <span className={cn(active ? "font-medium text-foreground" : "text-muted-foreground")}>{step}</span>
            {index < STEPS.length - 1 ? <span className="text-subtle">→</span> : null}
          </li>
        )
      })}
    </ol>
  )
}

function downloadCsv(contents: string, filename: string) {
  const blob = new Blob([contents], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function Summary({ label, value, tone }: { label: string; value: number; tone?: "new" | "update" | "invalid" }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 text-2xl tabular-nums",
          tone === "new" && "text-success-ink",
          tone === "update" && "text-info-ink",
          tone === "invalid" && value > 0 && "text-destructive-ink"
        )}
      >
        {showNumber(value)}
      </p>
    </div>
  )
}

export function CreatorImportWorkflow() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<"analyze" | "commit" | null>(null)

  const step = outcome ? 5 : analysis ? 3 : file ? 2 : 1

  const reset = () => {
    setFile(null)
    setAnalysis(null)
    setOutcome(null)
    setError(null)
    if (inputRef.current) inputRef.current.value = ""
  }

  const chooseFile = (next: File | null) => {
    setAnalysis(null)
    setOutcome(null)
    setError(null)
    if (next && !/\.csv$/i.test(next.name)) {
      setFile(null)
      setError("Upload a .csv file. Export your sheet as CSV first.")
      return
    }
    setFile(next)
  }

  const send = async (mode: "analyze" | "commit") => {
    if (!file) return
    setBusy(mode)
    setError(null)
    try {
      const body = new FormData()
      body.set("file", file)
      body.set("mode", mode)
      const response = await fetch("/api/admin/creators/import", { method: "POST", body })
      const payload = (await response.json()) as Record<string, unknown>
      if (!response.ok) {
        setError(String(payload.error ?? "That import could not be processed."))
        return
      }
      if (mode === "analyze") setAnalysis(payload as unknown as Analysis)
      else setOutcome(payload.outcome as Outcome)
    } catch {
      setError("The upload did not reach the server. Check your connection and try again.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <StepRail current={step} />

      {error ? (
        <Notice tone="error" title="That file was not imported">
          {error}
        </Notice>
      ) : null}

      {outcome ? (
        <Panel>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-success-soft text-success-ink">
              <CheckIcon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg">Import complete</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {analysis?.filename ?? "Your file"} has been processed into the creator database.
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Summary label="Rows processed" value={outcome.totalRows} />
            <Summary label="Creators added" value={outcome.created} tone="new" />
            <Summary label="Creators updated" value={outcome.updated} tone="update" />
            <Summary label="Rows not imported" value={outcome.invalid} tone="invalid" />
          </div>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button nativeButton={false} render={<a href="/admin/creators" />}>
              View Creator Database
            </Button>
            {analysis?.errorCsv ? (
              <Button
                variant="outline"
                data-icon="inline-start"
                onClick={() => downloadCsv(analysis.errorCsv as string, "camilot-import-errors.csv")}
              >
                <DownloadIcon className="size-4" />
                Download Error CSV
              </Button>
            ) : null}
            <Button nativeButton={false} variant="outline" render={<a href="/admin/creators/imports" />}>
              View Import History
            </Button>
            <Button variant="ghost" data-icon="inline-start" onClick={reset}>
              <RefreshCwIcon className="size-4" />
              Import another file
            </Button>
          </div>
        </Panel>
      ) : (
        <>
          <Panel>
            <div
              onDragOver={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault()
                setDragging(false)
                chooseFile(event.dataTransfer.files?.[0] ?? null)
              }}
              className={cn(
                "rounded-xl border border-dashed px-6 py-10 text-center transition-colors duration-150",
                dragging ? "border-coral bg-coral-soft/40" : "border-border-strong bg-surface-sunken"
              )}
            >
              <span className="mx-auto mb-4 grid size-11 place-items-center rounded-xl bg-surface text-muted-foreground">
                <FileSpreadsheetIcon className="size-5" />
              </span>
              {file ? (
                <>
                  <p className="font-medium">{file.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {(file.size / 1024).toFixed(0)} KB ready to validate
                  </p>
                </>
              ) : (
                <>
                  <p className="font-medium">Drop your creator CSV here</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Or choose a file. Nothing is written until you confirm the preview.
                  </p>
                </>
              )}
              <input
                ref={inputRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
              />
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Button variant="outline" data-icon="inline-start" onClick={() => inputRef.current?.click()}>
                  <UploadIcon className="size-4" />
                  {file ? "Choose a different file" : "Choose CSV file"}
                </Button>
                {file ? (
                  <Button onClick={() => void send("analyze")} disabled={busy !== null}>
                    {busy === "analyze" ? <Spinner /> : null}
                    {busy === "analyze" ? "Validating" : analysis ? "Validate again" : "Validate file"}
                  </Button>
                ) : null}
                {file ? (
                  <Button variant="ghost" data-icon="inline-start" onClick={reset}>
                    <XIcon className="size-4" />
                    Remove
                  </Button>
                ) : null}
              </div>
            </div>
          </Panel>

          {analysis ? (
            <Panel>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg">Preview</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Nothing has been written yet. Review what will change, then confirm.
                  </p>
                </div>
                <Badge variant="outline">{analysis.filename}</Badge>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Summary label="Rows in file" value={analysis.totalRows} />
                <Summary label="New creators" value={analysis.newCount} tone="new" />
                <Summary label="Existing creators to update" value={analysis.updateCount} tone="update" />
                <Summary label="Rows that cannot be imported" value={analysis.invalidCount} tone="invalid" />
              </div>

              <Notice tone="info" className="mt-5">
                Missing optional information will be preserved as unavailable and displayed as {NO_VALUE}. Creators
                will not be discarded because optional fields are missing.
              </Notice>

              {analysis.unknownColumns.length ? (
                <Notice tone="warning" title="Columns Camilot does not recognise" className="mt-3">
                  {analysis.unknownColumns.join(", ")}. These columns are ignored; the rest of each row still
                  imports.
                </Notice>
              ) : null}

              {analysis.preview.length ? (
                <div className="mt-5 grid grid-cols-1 gap-2.5">
                  <p className="eyebrow">
                    Rows to import
                    {analysis.newCount + analysis.updateCount > analysis.preview.length
                      ? ` · first ${analysis.preview.length} of ${analysis.newCount + analysis.updateCount}`
                      : ""}
                  </p>
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <Table className="min-w-[680px]">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-16">Row</TableHead>
                          <TableHead>Creator</TableHead>
                          <TableHead>Action</TableHead>
                          <TableHead>Creator Code</TableHead>
                          <TableHead>Platforms</TableHead>
                          <TableHead>Matched by</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analysis.preview.map((row) => (
                          <TableRow key={row.rowNumber}>
                            <TableCell className="tabular-nums text-muted-foreground">{row.rowNumber}</TableCell>
                            <TableCell className="font-medium">{row.name}</TableCell>
                            <TableCell>
                              <Badge variant={row.action === "new" ? "success" : "info"}>
                                {row.action === "new" ? "New" : "Update"}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {row.creatorCode ?? <span className="text-subtle">Assigned on import</span>}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {row.platforms.length ? row.platforms.join(", ") : NO_VALUE}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {row.matchedBy ? MATCHED_LABEL[row.matchedBy] : NO_VALUE}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : (
                <Notice tone="warning" title="Nothing in this file can be imported" className="mt-5">
                  Every row is missing either a creator name or a social platform with both a channel name and a
                  URL. Fix the rows listed below and upload again.
                </Notice>
              )}

              {analysis.issues.length ? (
                <div className="mt-6 grid grid-cols-1 gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="eyebrow flex items-center gap-2">
                      <AlertTriangleIcon className="size-3.5 text-warning-ink" />
                      Rows needing attention
                      {analysis.issues.length < analysis.invalidCount ? ` · first ${analysis.issues.length}` : ""}
                    </p>
                    {analysis.errorCsv ? (
                      <Button
                        size="sm"
                        variant="outline"
                        data-icon="inline-start"
                        onClick={() => downloadCsv(analysis.errorCsv as string, "camilot-import-errors.csv")}
                      >
                        <DownloadIcon className="size-3.5" />
                        Download Error CSV
                      </Button>
                    ) : null}
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <Table className="min-w-[560px]">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-16">Row</TableHead>
                          <TableHead>Creator</TableHead>
                          <TableHead>Problem</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analysis.issues.map((issue) => (
                          <TableRow key={`${issue.rowNumber}-${issue.problem}`}>
                            <TableCell className="tabular-nums text-muted-foreground">{issue.rowNumber}</TableCell>
                            <TableCell>{issue.creatorName || NO_VALUE}</TableCell>
                            <TableCell className="text-muted-foreground">{issue.problem}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <Button
                  onClick={() => void send("commit")}
                  disabled={busy !== null || analysis.preview.length === 0}
                >
                  {busy === "commit" ? <Spinner /> : null}
                  {busy === "commit"
                    ? "Importing"
                    : `Confirm and import ${showNumber(analysis.newCount + analysis.updateCount)} rows`}
                </Button>
                <Button variant="ghost" onClick={reset} disabled={busy !== null}>
                  Cancel
                </Button>
              </div>
            </Panel>
          ) : null}
        </>
      )}
    </div>
  )
}
